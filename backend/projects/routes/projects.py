from flask import Blueprint, jsonify, request

from middleware.auth import current_user, require_roles
from models.project import ProjectCreate, ProjectUpdate, ProjectMemberUpdate
from services.project_service import ProjectService
from config import get_settings

projects_bp = Blueprint("projects", __name__)
settings = get_settings()


@projects_bp.post("/")
@require_roles({settings.role_manager, settings.role_hr})
def create_project():
    """Create a new project. Only 'name' is required; 'description' is optional. Members are not accepted here."""
    try:
        user = current_user()
        data = request.get_json()

        if not data:
            return jsonify({"error": {"code": "INVALID_REQUEST", "message": "Request body required"}}), 400

        # Will validate only name and optional description
        project_data = ProjectCreate(**data)

        owner_id = user["user_id"]
        owner_name = f"User {owner_id}"  # In real app, fetch from user service

        service = ProjectService()
        _ = service.create_project(project_data, owner_id, owner_name)

        # Return only a success message as requested
        return jsonify({
            "success": True,
            "message": "Project created successfully"
        }), 201

    except ValueError as e:
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}), 400
    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to create project"}}), 500


@projects_bp.get("/")
def list_projects():
    """List projects accessible to user"""
    try:
        user = current_user()

        # Query parameters
        status = request.args.get("status")
        include_deleted = request.args.get("include_deleted", "false").lower() == "true"
        page = int(request.args.get("page", settings.default_page))
        limit = int(request.args.get("limit", settings.default_limit))

        # Validate pagination
        if page < 1:
            page = 1
        if limit < 1 or limit > settings.max_limit:
            limit = settings.default_limit

        # HR only can see deleted projects
        if include_deleted and user["role"] != settings.role_hr:
            include_deleted = False

        service = ProjectService()
        result = service.get_projects(
            user_id=user["user_id"],
            user_role=user["role"],
            status=status,
            include_deleted=include_deleted,
            page=page,
            limit=limit
        )

        return jsonify({
            "success": True,
            "data": {
                "projects": [p.dict() for p in result["projects"]],
                "pagination": result["pagination"]
            }
        }), 200

    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to list projects"}}), 500


@projects_bp.get("/<project_id>")
def get_project(project_id):
    """Get single project by ID"""
    try:
        user = current_user()

        service = ProjectService()
        project = service.get_project_by_id(
            project_id=project_id,
            user_id=user["user_id"],
            user_role=user["role"]
        )

        if not project:
            return jsonify({"error": {"code": "PROJECT_NOT_FOUND", "message": "Project not found"}}), 404

        return jsonify({
            "success": True,
            "data": project.dict()
        }), 200

    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to get project"}}), 500


@projects_bp.put("/<project_id>")
@require_roles({settings.role_manager, settings.role_hr})
def update_project(project_id):
    """Update project details"""
    try:
        user = current_user()
        data = request.get_json()

        if not data:
            return jsonify({"error": {"code": "INVALID_REQUEST", "message": "Request body required"}}), 400

        update_data = ProjectUpdate(**data)

        service = ProjectService()
        project = service.update_project(
            project_id=project_id,
            update_data=update_data,
            user_id=user["user_id"],
            user_role=user["role"]
        )

        if not project:
            return jsonify({"error": {"code": "PROJECT_NOT_FOUND", "message": "Project not found or access denied"}}), 404

        return jsonify({
            "success": True,
            "message": "Project updated successfully",
            "data": project.dict()
        }), 200

    except ValueError as e:
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}), 400
    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to update project"}}), 500


@projects_bp.patch("/<project_id>/members")
@require_roles({settings.role_manager, settings.role_hr})
def update_project_members(project_id):
    """Add or remove project members"""
    try:
        user = current_user()
        data = request.get_json()

        if not data:
            return jsonify({"error": {"code": "INVALID_REQUEST", "message": "Request body required"}}), 400

        member_update = ProjectMemberUpdate(**data)

        service = ProjectService()
        project = service.update_project_members(
            project_id=project_id,
            member_update=member_update,
            user_id=user["user_id"],
            user_role=user["role"]
        )

        if not project:
            return jsonify({"error": {"code": "PROJECT_NOT_FOUND", "message": "Project not found or access denied"}}), 404

        return jsonify({
            "success": True,
            "message": "Project members updated successfully",
            "data": {
                "project_id": project.project_id,
                "added": len(member_update.members) if member_update.members else 0,
                "removed": len(member_update.user_ids) if member_update.user_ids else 0,
                "current_member_count": project.member_count
            }
        }), 200

    except ValueError as e:
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}), 400
    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to update project members"}}), 500


@projects_bp.delete("/<project_id>")
@require_roles({settings.role_manager, settings.role_hr})
def delete_project(project_id):
    """Soft delete project"""
    try:
        user = current_user()

        service = ProjectService()
        success = service.delete_project(
            project_id=project_id,
            user_id=user["user_id"],
            user_role=user["role"]
        )

        if not success:
            return jsonify({"error": {"code": "PROJECT_NOT_FOUND", "message": "Project not found or access denied"}}), 404

        return jsonify({
            "success": True,
            "message": "Project deleted successfully. It will be permanently removed in 30 days.",
            "data": {
                "project_id": project_id,
                "deleted": True
            }
        }), 200

    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to delete project"}}), 500


@projects_bp.post("/<project_id>/restore")
@require_roles({settings.role_hr})
def restore_project(project_id):
    """Restore soft-deleted project (HR only)"""
    try:
        user = current_user()

        service = ProjectService()
        project = service.restore_project(
            project_id=project_id,
            user_id=user["user_id"],
            user_role=user["role"]
        )

        if not project:
            return jsonify({"error": {"code": "PROJECT_NOT_FOUND", "message": "Project not found or not deleted"}}), 404

        return jsonify({
            "success": True,
            "message": "Project restored successfully",
            "data": project.dict()
        }), 200

    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to restore project"}}), 500