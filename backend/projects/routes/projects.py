from flask import Blueprint, jsonify, request

from auth_helper import require_any_role, require_role
from models.project import ProjectCreate, ProjectUpdate
from services.project_service import ProjectService
from config import get_settings

projects_bp = Blueprint("projects", __name__)
settings = get_settings()


@projects_bp.post("/")
@require_any_role(['manager', 'hr'])
def create_project(user_data):
    """Create a new project. Only 'name' is required; 'description' is optional. Members are not accepted here."""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}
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
@require_any_role(['hr', 'manager', 'staff'])
def list_projects(user_data):
    """List projects accessible to user"""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}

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
                "projects": [p.model_dump(mode="json") for p in result["projects"]],
                "pagination": result["pagination"]
            }
        }), 200

    except Exception as e:
        return jsonify({
            "error": {
                "code": "INTERNAL_ERROR",
                "message": f"Failed to list projects: {str(e)}"
            }
        }), 500


@projects_bp.get("/<project_id>")
@require_any_role(['hr', 'manager', 'staff'])
def get_project(user_data, project_id):
    """Get single project by ID"""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}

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
            "data": project.model_dump(mode="json")
        }), 200

    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to get project"}}), 500


@projects_bp.put("/<project_id>")
@require_any_role(['manager', 'hr'])
def update_project(user_data, project_id):
    """Update project details"""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}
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
            "data": project.model_dump(mode="json")
        }), 200

    except ValueError as e:
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}), 400
    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to update project"}}), 500




@projects_bp.delete("/<project_id>")
@require_any_role(['manager', 'hr'])
def delete_project(user_data, project_id):
    """Soft delete project"""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}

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
@require_role('hr')
def restore_project(user_data, project_id):
    """Restore soft-deleted project (HR only)"""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}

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
            "data": project.model_dump(mode="json")
        }), 200

    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to restore project"}}), 500