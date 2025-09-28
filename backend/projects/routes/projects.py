from flask import Blueprint, jsonify, request

from auth_helper import require_any_role, require_role
from models.project import ProjectCreate, ProjectUpdate
from services.project_service import ProjectService
from config import get_settings

projects_bp = Blueprint("projects", __name__)
settings = get_settings()

def _service_key_valid() -> bool:
    """
    Simple service-to-service authentication using a static API key.
    Accepts either:
      - X-Service-Key: <key>
      - Authorization: Service <key>
    """
    # Handle missing config attribute gracefully
    configured = getattr(settings, "service_api_key", "")
    if not configured:
        return False

    key = request.headers.get("X-Service-Key") or request.headers.get("X-Service-Token")
    if not key:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Service "):
            key = auth.split(" ", 1)[1].strip()

    return key == configured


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

        # Also include tasks for this project (dynamic, no denormalized IDs stored)
        query = {
            "$or": [
                {"project_id": project_id},
                {"project": project_id}
            ]
        }
        cursor = service.tasks_collection.find(query, {"_id": 0})
        tasks = list(cursor)

        project_json = project.model_dump(mode="json")
        project_json["tasks"] = tasks

        return jsonify({
            "success": True,
            "data": project_json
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


@projects_bp.post("/personal")
@require_any_role(['hr', 'manager', 'staff'])
def get_or_create_personal_project(user_data):
    """
    Get or create the caller's personal project.
    - ID format: OWN-XXXXXX
    - type: 'personal'
    """
    try:
        owner_id = user_data["id"]
        owner_name = f"User {owner_id}"  # TODO: replace with real profile lookup if available
        service = ProjectService()
        project = service.get_or_create_personal_project(owner_id=owner_id, owner_name=owner_name)
        return jsonify({
            "success": True,
            "data": project.model_dump(mode="json")
        }), 200
    except Exception as e:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": f"Failed to get/create personal project: {str(e)}"}}), 500


@projects_bp.post("/<project_id>/members")
def service_add_member(project_id):
    """
    Service endpoint: add a member to a project if not exists.
    Auth: X-Service-Key or Authorization: Service <key>
    Body: { "user_id": str, "user_name": str, "role": "staff"|"manager" }
    """
    if not _service_key_valid():
        return jsonify({"error": {"code": "UNAUTHORIZED", "message": "Invalid or missing service key"}}), 401

    try:
        data = request.get_json() or {}
        user_id = data.get("user_id")
        user_name = data.get("user_name")
        role = data.get("role")

        if not user_id or not user_name or not role:
            return jsonify({"error": {"code": "INVALID_REQUEST", "message": "user_id, user_name and role are required"}}), 400

        service = ProjectService()
        added = service.add_member_if_not_exists(
            project_id=project_id,
            user_id=str(user_id),
            user_name=str(user_name),
            role=str(role),
        )
        return jsonify({
            "success": True,
            "data": {"added": added}
        }), 200

    except ValueError as e:
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}), 400
    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to add member"}}), 500


@projects_bp.get("/<project_id>/validate-access")
def service_validate_access(project_id):
    """
    Service endpoint: validate if a user has access to a project and whether they are a member.
    Auth: X-Service-Key or Authorization: Service <key>
    Query params: user_id, user_role
    Returns: { has_access: bool, is_member: bool, project_type: str|None }
    """
    if not _service_key_valid():
        return jsonify({"error": {"code": "UNAUTHORIZED", "message": "Invalid or missing service key"}}), 401

    try:
        user_id = request.args.get("user_id")
        user_role = request.args.get("user_role")

        if not user_id or not user_role:
            return jsonify({"error": {"code": "INVALID_REQUEST", "message": "user_id and user_role are required"}}), 400

        service = ProjectService()
        project = service.get_project_by_id(project_id=project_id, user_id=user_id, user_role=user_role)

        has_access = project is not None
        is_member = False
        project_type = None

        if project:
            project_type = getattr(project, "type", None)
            is_member = (project.owner_id == user_id) or any(m.user_id == user_id for m in project.members)

        return jsonify({
            "success": True,
            "data": {
                "has_access": has_access,
                "is_member": is_member,
                "project_type": project_type or "unknown"
            }
        }), 200

    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to validate access"}}), 500

@projects_bp.get("/<project_id>/tasks")
@require_any_role(['hr', 'manager', 'staff'])
def get_project_tasks(user_data, project_id):
    """
    List tasks for a project (simple proxy via shared DB).
    - Auth: User JWT
    - Access: HR or users with access to the project
    - Note: Reads tasks from shared MongoDB (no coupling to Tasks HTTP API)
    """
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}
        service = ProjectService()

        # Validate project access
        project = service.get_project_by_id(
            project_id=project_id,
            user_id=user["user_id"],
            user_role=user["role"]
        )
        if not project:
            return jsonify({"error": {"code": "PROJECT_NOT_FOUND", "message": "Project not found or access denied"}}), 404

        # Basic filtering by project id (be lenient to current tasks schema)
        query = {
            "$or": [
                {"project_id": project_id},
                {"project": project_id}
            ]
        }

        # Optional filters: assignee/status (kept simple)
        assigned_to = request.args.get("assigned_to")
        status = request.args.get("status")
        if assigned_to:
            query["assigned_users"] = {"$in": [assigned_to]}
        if status:
            query["status"] = status

        cursor = service.tasks_collection.find(query, {"_id": 0})
        tasks = list(cursor)

        return jsonify({"success": True, "data": {"tasks": tasks}}), 200

    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to get project tasks"}}), 500


@projects_bp.post("/internal/projects/personal/<user_id>/delete")
def service_delete_personal_project(user_id):
    """
    Service endpoint to delete (soft delete) a user's personal project.
    - Auth: X-Service-Key or Authorization: Service &lt;key&gt;
    - Behavior: Calls standard delete flow with HR privileges
    """
    if not _service_key_valid():
        return jsonify({"error": {"code": "UNAUTHORIZED", "message": "Invalid or missing service key"}}), 401
    try:
        service = ProjectService()
        # Personal projects now use random IDs (OWN-XXXXXX). Find by owner/type.
        doc = service.collection.find_one({"owner_id": user_id, "type": "personal"})
        if not doc:
            return jsonify({"error": {"code": "PROJECT_NOT_FOUND", "message": "Personal project not found"}}), 404

        project_id = doc.get("project_id")

        success = service.delete_project(
            project_id=project_id,
            user_id=user_id,
            user_role=settings.role_hr  # Elevate to HR for system-initiated deletion
        )
        if not success:
            return jsonify({"error": {"code": "PROJECT_NOT_FOUND", "message": "Personal project not found or cannot be deleted"}}), 404

        return jsonify({
            "success": True,
            "message": "Personal project deletion initiated",
            "data": {"project_id": project_id}
        }), 200

    except Exception:
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "Failed to delete personal project"}}), 500