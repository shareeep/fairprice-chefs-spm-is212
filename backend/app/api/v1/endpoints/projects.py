from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Query

from app.core.security import get_current_user
from app.models.user import UserContext
from app.models.project import ProjectListResponse, DeleteProjectResponse
from app.services.project_service import (
    list_user_projects_service,
    delete_project_service,
)

router = APIRouter()


@router.get("", response_model=ProjectListResponse)
async def list_user_projects(
    request: Request,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    status: Optional[str] = Query(default=None),
    current_user: UserContext = Depends(get_current_user),
):
    """
    Returns projects the authenticated user is a member/owner of.
    Excludes deleted projects.
    """
    repo = request.app.state.project_repo
    return await list_user_projects_service(
        repo=repo,
        current_user=current_user,
        limit=limit,
        offset=offset,
        status=status,
    )


@router.delete("/{project_id}", response_model=DeleteProjectResponse)
async def delete_project(
    project_id: str,
    request: Request,
    current_user: UserContext = Depends(get_current_user),
):
    """
    Deletes a project using hybrid strategy with RBAC:
    - Authorization policy:
        - HR/Admin: may delete ANY project (override)
        - Manager: may delete ONLY if they are the project owner
        - Member: cannot delete
    - Behavior: soft-delete immediately (hidden from all lists)
    - Errors:
        404 if not found
        403 if role not permitted or manager not owner
        409 if already deleted
    """
    repo = request.app.state.project_repo
    return await delete_project_service(repo=repo, project_id=project_id, current_user=current_user)