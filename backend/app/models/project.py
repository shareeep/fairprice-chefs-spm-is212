from __future__ import annotations

from datetime import datetime, timedelta
from typing import List, Optional

from pydantic import BaseModel, Field


# API response shape for a single project in lists
class ProjectOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    owner_id: str
    created_at: datetime
    updated_at: datetime
    # Derived fields (optional for UI convenience)
    is_owner: Optional[bool] = None

    model_config = {"json_schema_extra": {"example": {
        "id": "proj_123",
        "name": "Project Alpha",
        "description": "Short description",
        "owner_id": "user_1",
        "created_at": "2024-01-15T10:00:00Z",
        "updated_at": "2024-01-15T10:00:00Z",
        "is_owner": True
    }}}


# Internal representation used by repository (DB-agnostic but richer)
class ProjectInternal(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    owner_id: str
    member_ids: List[str] = Field(default_factory=list)

    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    # Soft-delete lifecycle (hybrid strategy)
    is_deleted: bool = False
    deleted_at: Optional[datetime] = None
    deleted_by: Optional[str] = None
    permanent_deletion_date: Optional[datetime] = None

    status: str = "active"  # active | archived | deleted
    version: int = 1

    def to_public(self, current_user_id: Optional[str] = None) -> ProjectOut:
        return ProjectOut(
            id=self.id,
            name=self.name,
            description=self.description,
            owner_id=self.owner_id,
            created_at=self.created_at,
            updated_at=self.updated_at,
            is_owner=(current_user_id == self.owner_id) if current_user_id else None,
        )

    def apply_soft_delete(self, by_user_id: str, retention_days: int = 30) -> None:
        now = datetime.utcnow()
        self.is_deleted = True
        self.deleted_at = now
        self.deleted_by = by_user_id
        self.permanent_deletion_date = now + timedelta(days=retention_days)
        self.status = "deleted"
        self.version += 1
        self.updated_at = now


class ProjectListResponse(BaseModel):
    projects: List[ProjectOut]
    total: int
    limit: int
    offset: int


class DeleteProjectResponse(BaseModel):
    message: str
    project_id: str
    deleted_at: Optional[datetime] = None
    permanent_deletion_date: Optional[datetime] = None