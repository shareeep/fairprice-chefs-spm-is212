from datetime import datetime
from typing import Optional

from config import get_settings
from pydantic import BaseModel, Field, field_validator


class ProjectMember(BaseModel):
    user_id: str
    user_name: str
    # Accept broader roles to avoid rejecting legacy/seeded data (kept lowercase convention)
    role: str = Field(..., pattern=r"^(staff|manager|hr|admin)$")
    added_date: datetime = Field(default_factory=datetime.utcnow)

    @field_validator("user_id", mode="before")
    def _user_id_to_str(cls, v):
        return str(v) if v is not None else v

    @field_validator("role", mode="before")
    def _normalize_role(cls, v):
        # Normalize to lowercase and coerce unknown roles to 'staff' (safe default)
        s = str(v).lower() if v is not None else "staff"
        return s if s in {"staff", "manager", "hr", "admin"} else "staff"


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = Field(None, min_length=0, max_length=500)


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = Field(None, min_length=1, max_length=500)
    status: Optional[str] = Field(
        None, pattern=r"^(active|completed|on_hold|cancelled)$"
    )


class Project(BaseModel):
    project_id: str
    name: str
    description: str
    status: str
    owner_id: str
    owner_name: str
    type: str = Field(default="regular", pattern=r"^(regular|personal)$")
    members: list[ProjectMember] = Field(default_factory=list)
    created_date: datetime
    updated_date: datetime
    deleted: bool = False
    deletion_date: Optional[datetime] = None
    permanent_deletion_date: Optional[datetime] = None
    created_by: str
    updated_by: str

    model_config = {
        "ser_json_timedelta": "iso8601",
        "ser_json_bytes": "base64",
        "json_encoders": {datetime: lambda v: v.isoformat() + "Z"},
    }

    @field_validator("owner_id", "created_by", "updated_by", mode="before")
    def _ids_to_str(cls, v):
        return str(v) if v is not None else v

    @property
    def member_count(self) -> int:
        return len(self.members)

    @property
    def is_deleted(self) -> bool:
        return self.deleted

    @property
    def is_personal(self) -> bool:
        # Use both type field and ID prefix for validation
        # Both should align for data integrity
        type_is_personal = (self.type or "").lower() == "personal"
        id_is_personal = self.project_id.startswith("OWN-")
        return type_is_personal and id_is_personal

    def can_access(self, user_id: str, user_role: str) -> bool:
        """Check if user can access this project"""
        settings = get_settings()

        # HR/Admin can access everything
        if user_role == settings.role_hr:
            return True

        # Personal projects: only owner (and HR above) can access
        if self.is_personal:
            return self.owner_id == user_id

        # Managers can access projects they own OR where they are members
        if user_role == settings.role_manager:
            if self.owner_id == user_id:
                return True
            if any(m.user_id == user_id for m in self.members):
                return True

        # Staff can access projects they're members of (and personal handled above)
        if user_role == settings.role_staff:
            return any(m.user_id == user_id for m in self.members)

        return False

    def can_modify(self, user_id: str, user_role: str) -> bool:
        """Check if user can modify this project"""
        settings = get_settings()

        # HR/Admin can modify everything
        if user_role == settings.role_hr:
            return True

        # Personal projects: owners can modify their own personal project
        # (Deletion restrictions handled in service layer)
        if self.is_personal and self.owner_id == user_id:
            return True

        # Managers can modify their own projects
        if user_role == settings.role_manager and self.owner_id == user_id:
            return True

        return False


def generate_project_id(is_personal: bool = False) -> str:
    """Generate unique project ID: PRJ-XXXXXX for regular, OWN-XXXXXX for personal"""
    import uuid

    prefix = "OWN" if is_personal else "PRJ"
    return f"{prefix}-{uuid.uuid4().hex[:6].upper()}"
