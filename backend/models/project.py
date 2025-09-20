from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field, validator

from config import get_settings


class ProjectMember(BaseModel):
    user_id: int
    user_name: str
    role: str = Field(..., regex=r"^(staff|manager)$")
    added_date: datetime = Field(default_factory=datetime.utcnow)


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., min_length=1, max_length=500)
    status: str = Field(default="active", regex=r"^(active|completed|on_hold|cancelled)$")
    members: List[ProjectMember] = Field(default_factory=list)

    @validator("members")
    def validate_members(cls, v):
        if len(v) > 50:  # Reasonable limit
            raise ValueError("Too many members (max 50)")
        user_ids = [m.user_id for m in v]
        if len(set(user_ids)) != len(user_ids):
            raise ValueError("Duplicate user IDs in members")
        return v


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = Field(None, min_length=1, max_length=500)
    status: Optional[str] = Field(None, regex=r"^(active|completed|on_hold|cancelled)$")


class ProjectMemberUpdate(BaseModel):
    action: str = Field(..., regex=r"^(add|remove)$")
    members: Optional[List[ProjectMember]] = None
    user_ids: Optional[List[int]] = None

    @validator("members", "user_ids", pre=True, always=True)
    def validate_action_fields(cls, v, values, field):
        action = values.get("action")
        if action == "add" and field.name == "members" and not v:
            raise ValueError("members required for add action")
        if action == "remove" and field.name == "user_ids" and not v:
            raise ValueError("user_ids required for remove action")
        return v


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

    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat() + "Z"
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