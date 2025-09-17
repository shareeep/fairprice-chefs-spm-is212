from __future__ import annotations

from fastapi import HTTPException
from typing import Optional

from app.models.user import UserContext
from app.models.project import ProjectListResponse, DeleteProjectResponse


async def list_user_projects_service(
    repo,
    current_user: UserContext,
    limit: int = 20,
    offset: int = 0,
    status: Optional[str] = None,
) -> ProjectListResponse:
    """Return projects visible to the current user (owner or member), excluding deleted."""
    items, total = await repo.get_user_visible_projects(
        user_id=current_user.user_id, limit=limit, offset=offset, status=status
    )

    # Map to public shape and annotate is_owner
    projects_out = [p.to_public(current_user_id=current_user.user_id) for p in items]

    return ProjectListResponse(projects=projects_out, total=total, limit=limit, offset=offset)


async def delete_project_service(
    repo,
    project_id: str,
    current_user: UserContext,
) -> DeleteProjectResponse:
    """
    Delete a project using hybrid strategy with role-based authorization.

    Policy:
      - HR and Admin can delete ANY project (override).
      - Managers can delete ONLY if they are the project owner.
      - Members cannot delete.
    """
    proj = await repo.get_project_by_id(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")

    role = (current_user.role or "member").lower()
    allowed_roles = {"manager", "hr", "admin"}

    if role not in allowed_roles:
        # Role not permitted to delete at all
        raise HTTPException(
            status_code=403,
            detail="Only Manager or HR/Admin roles may delete projects.",
        )

    # HR/Admin override: can delete regardless of ownership
    is_override = role in {"hr", "admin"}

    # Managers must be the owner
    if not is_override:
        is_owner = await repo.is_project_owner(project_id=project_id, user_id=current_user.user_id)
        if not is_owner:
            raise HTTPException(
                status_code=403,
                detail="Managers may only delete projects they own.",
            )

    # Already deleted?
    if proj.is_deleted:
        raise HTTPException(status_code=409, detail="Project already deleted")

    ok = await repo.soft_delete_project(project_id=project_id, by_user_id=current_user.user_id)
    if not ok:
        # If soft delete failed for an unexpected reason, surface 409 or 500 as appropriate.
        raise HTTPException(status_code=409, detail="Unable to delete project")

    # Re-fetch to include updated timestamps
    proj_after = await repo.get_project_by_id(project_id)
    return DeleteProjectResponse(
        message="Project deleted successfully",
        project_id=project_id,
        deleted_at=proj_after.deleted_at if proj_after else None,
        permanent_deletion_date=proj_after.permanent_deletion_date if proj_after else None,
    )