from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field
from pydantic import field_validator, model_validator

from config import get_settings


class ProjectMember(BaseModel):
    user_id: int
    user_name: str
    role: str = Field(..., pattern=r"^(staff|manager)$")
    added_date: datetime = Field(default_factory=datetime.utcnow)


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., min_length=1, max_length=500)
    status: str = Field(default="active", pattern=r"^(active|completed|on_hold|cancelled)$")
    members: List[ProjectMember] = Field(default_factory=list)

    @field_validator("members")
    @classmethod
    def validate_members(cls, v: List[ProjectMember]) -> List[ProjectMember]:
        if len(v) > 50:  # Reasonable limit
            raise ValueError("Too many members (max 50)")
        user_ids = [m.user_id for m in v]
        if len(set(user_ids)) != len(user_ids):
            raise ValueError("Duplicate user IDs in members")
        return v


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = Field(None, min_length=1, max_length=500)
    status: Optional[str] = Field(None, pattern=r"^(active|completed|on_hold|cancelled)$")


class ProjectMemberUpdate(BaseModel):
    action: str = Field(..., pattern=r"^(add|remove)$")
    members: Optional[List[ProjectMember]] = None
    user_ids: Optional[List[int]] = None

    @model_validator(mode="after")
    def validate_action_fields(self):
        if self.action == "add" and not self.members:
            raise ValueError("members required for add action")
        if self.action == "remove" and not self.user_ids:
            raise ValueError("user_ids required for remove action")
        return self


class Project(BaseModel):
    project_id: str
    name: str
    description: str
    status: str
    owner_id: int
    owner_name: str
    members: List[ProjectMember] = Field(default_factory=list)
    created_date: datetime
    updated_date: datetime
    deleted: bool = False
    deletion_date: Optional[datetime] = None
    permanent_deletion_date: Optional[datetime] = None
    created_by: int
    updated_by: int

    model_config = {
        "ser_json_timedelta": "iso8601",
        "ser_json_bytes": "base64",
        "json_encoders": {datetime: lambda v: v.isoformat() + "Z"},
    }

    @property
    def member_count(self) -> int:
        return len(self.members)

    @property
    def is_deleted(self) -> bool:
        return self.deleted

    def can_access(self, user_id: int, user_role: str) -> bool:
        """Check if user can access this project"""
        settings = get_settings()

        # HR/Admin can access everything
        if user_role == settings.role_hr:
            return True

        # Managers can access their own projects
        if user_role == settings.role_manager and self.owner_id == user_id:
            return True

        # Staff can access projects they're members of
        if user_role == settings.role_staff:
            return any(m.user_id == user_id for m in self.members)

        return False

    def can_modify(self, user_id: int, user_role: str) -> bool:
        """Check if user can modify this project"""
        settings = get_settings()

        # HR/Admin can modify everything
        if user_role == settings.role_hr:
            return True

        # Managers can modify their own projects
        if user_role == settings.role_manager and self.owner_id == user_id:
            return True

        return False


def generate_project_id() -> str:
    """Generate unique project ID: PRJ-XXXXXX"""
    import uuid
    return f"PRJ-{uuid.uuid4().hex[:6].upper()}"