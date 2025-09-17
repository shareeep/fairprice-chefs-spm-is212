from __future__ import annotations

from datetime import datetime
from typing import Dict, List, Optional, Tuple

from app.models.project import ProjectInternal
from app.config import settings


class MockProjectRepository:
    """
    In-memory mock repository to unblock backend development without a real DB.

    - Stores projects in a dict keyed by project.id
    - Provides capability-driven methods used by services/endpoints
    - Seed method pre-populates a few projects and memberships
    """

    def __init__(self) -> None:
        self._projects: Dict[str, ProjectInternal] = {}

    async def seed(self) -> None:
        now = datetime.utcnow()
        # Users:
        # - user_owner owns proj_1 and proj_3
        # - user_member is a member of proj_2 (owned by someone else)
        # - user_stranger has no access
        samples: List[ProjectInternal] = [
            ProjectInternal(
                id="proj_1",
                name="Owner Project",
                description="Project owned by user_owner",
                owner_id="user_owner",
                member_ids=["user_member"],
                created_at=now,
                updated_at=now,
                status="active",
            ),
            ProjectInternal(
                id="proj_2",
                name="Membership Project",
                description="Project where user_member participates",
                owner_id="user_other",
                member_ids=["user_member"],
                created_at=now,
                updated_at=now,
                status="active",
            ),
            ProjectInternal(
                id="proj_3",
                name="Already Deleted Project",
                description="Already soft-deleted to test 409",
                owner_id="user_owner",
                member_ids=[],
                created_at=now,
                updated_at=now,
                status="deleted",
                is_deleted=True,
                deleted_at=now,
                deleted_by="user_owner",
                permanent_deletion_date=now,
            ),
        ]
        self._projects = {p.id: p for p in samples}

    # Capability: fetch visible projects for a user (owner or member), excluding deleted
    async def get_user_visible_projects(
        self, user_id: str, limit: int = 20, offset: int = 0, status: Optional[str] = None
    ) -> Tuple[List[ProjectInternal], int]:
        items: List[ProjectInternal] = []
        for proj in self._projects.values():
            if proj.is_deleted:
                continue
            if status and proj.status != status:
                continue
            if proj.owner_id == user_id or user_id in proj.member_ids:
                items.append(proj)

        total = len(items)
        # pagination
        items = items[offset : offset + limit]
        return items, total

    # Capability: fetch single project (even if deleted) - service decides how to handle
    async def get_project_by_id(self, project_id: str) -> Optional[ProjectInternal]:
        return self._projects.get(project_id)

    # Capability: check ownership
    async def is_project_owner(self, project_id: str, user_id: str) -> bool:
        proj = self._projects.get(project_id)
        if not proj:
            return False
        return proj.owner_id == user_id

    # Capability: soft delete (hybrid policy)
    async def soft_delete_project(self, project_id: str, by_user_id: str) -> bool:
        proj = self._projects.get(project_id)
        if not proj:
            return False
        if proj.is_deleted:
            return False
        proj.apply_soft_delete(by_user_id=by_user_id, retention_days=settings.soft_delete_retention_days)
        # Persist back (in-memory)
        self._projects[project_id] = proj
        return True

    # Capability: hard delete (not used in default hybrid path but available)
    async def hard_delete_project(self, project_id: str) -> bool:
        return self._projects.pop(project_id, None) is not None