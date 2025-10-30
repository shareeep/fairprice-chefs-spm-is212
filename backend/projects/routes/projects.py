from auth_helper import require_any_role, require_role
from config import get_settings
from flask import Blueprint, jsonify, request
from models.project import ProjectCreate, ProjectUpdate
from services.project_service import ProjectService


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
@require_any_role(["manager", "hr"])
def create_project(user_data):
    """Create a new project. Only 'name' is required; 'description' is optional. Members are not accepted here."""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}
        data = request.get_json()

        if not data:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "INVALID_REQUEST",
                            "message": "Request body required",
                        }
                    }
                ),
                400,
            )

        # Will validate only name and optional description
        project_data = ProjectCreate(**data)

        owner_id = user["user_id"]
        owner_name = f"User {owner_id}"  # In real app, fetch from user service

        service = ProjectService()
        _ = service.create_project(project_data, owner_id, owner_name)

        # Return only a success message as requested
        return (
            jsonify({"success": True, "message": "Project created successfully"}),
            201,
        )

    except ValueError as e:
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}), 400
    except Exception:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": "Failed to create project",
                    }
                }
            ),
            500,
        )


@projects_bp.get("/")
@require_any_role(["hr", "manager", "staff"])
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
            limit=limit,
        )

        # Support both Pydantic Project instances and dict fallbacks (from legacy/seed normalization)
        def _to_jsonable(doc):
            from datetime import datetime

            out = dict(doc)
            # Remove Mongo ObjectId that is not JSON serializable
            out.pop("_id", None)
            # Normalize datetimes to ISO strings
            for k in (
                "created_date",
                "updated_date",
                "deletion_date",
                "permanent_deletion_date",
            ):
                v = out.get(k)
                if isinstance(v, datetime):
                    out[k] = v.isoformat() + "Z"
            # Normalize members' added_date
            members = out.get("members")
            if isinstance(members, list):
                fixed = []
                for m in members:
                    if isinstance(m, dict):
                        mv = m.get("added_date")
                        if isinstance(mv, datetime):
                            m = {**m, "added_date": mv.isoformat() + "Z"}
                    fixed.append(m)
                out["members"] = fixed
            # Ensure simple strings for type/status if missing
            t = out.get("type") or "regular"
            out["type"] = str(t).lower()
            s = out.get("status") or "active"
            out["status"] = str(s).lower()
            return out

        projects_payload = []
        for item in result["projects"]:
            if hasattr(item, "model_dump"):
                projects_payload.append(item.model_dump(mode="json"))
            elif isinstance(item, dict):
                projects_payload.append(_to_jsonable(item))
            else:
                # Skip unknown item types
                continue

        return (
            jsonify(
                {
                    "success": True,
                    "data": {
                        "projects": projects_payload,
                        "pagination": result["pagination"],
                    },
                }
            ),
            200,
        )

    except Exception as e:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": f"Failed to list projects: {str(e)}",
                    }
                }
            ),
            500,
        )


@projects_bp.get("/<project_id>")
@require_any_role(["hr", "manager", "staff"])
def get_project(user_data, project_id):
    """Get single project by ID"""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}

        service = ProjectService()
        project = service.get_project_by_id(
            project_id=project_id, user_id=user["user_id"], user_role=user["role"]
        )

        if not project:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "PROJECT_NOT_FOUND",
                            "message": "Project not found",
                        }
                    }
                ),
                404,
            )

        # Also include tasks for this project (dynamic, no denormalized IDs stored)
        # Build base project filter
        project_match = {"$or": [{"project_id": project_id}, {"project": project_id}]}
        conditions = [project_match]

        # Restrict visibility for staff: creator, owner, or in assigned_users
        role = str(user["role"]).lower()
        user_id = str(user["user_id"])
        if role == settings.role_staff:
            visibility = {
                "$or": [
                    {"ownerId": user_id},
                    {"creatorId": user_id},
                    {"assigned_users": {"$in": [user_id]}},
                ]
            }
            conditions.append(visibility)

        final_query = {"$and": conditions} if len(conditions) > 1 else conditions[0]

        cursor = service.tasks_collection.find(final_query, {"_id": 0})
        tasks = list(cursor)

        project_json = project.model_dump(mode="json")
        project_json["tasks"] = tasks

        return jsonify({"success": True, "data": project_json}), 200

    except Exception:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": "Failed to get project",
                    }
                }
            ),
            500,
        )


@projects_bp.put("/<project_id>")
@require_any_role(["manager", "hr"])
def update_project(user_data, project_id):
    """Update project details"""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}
        data = request.get_json()

        if not data:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "INVALID_REQUEST",
                            "message": "Request body required",
                        }
                    }
                ),
                400,
            )

        update_data = ProjectUpdate(**data)

        service = ProjectService()
        project = service.update_project(
            project_id=project_id,
            update_data=update_data,
            user_id=user["user_id"],
            user_role=user["role"],
        )

        if not project:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "PROJECT_NOT_FOUND",
                            "message": "Project not found or access denied",
                        }
                    }
                ),
                404,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Project updated successfully",
                    "data": project.model_dump(mode="json"),
                }
            ),
            200,
        )

    except ValueError as e:
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}), 400
    except Exception:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": "Failed to update project",
                    }
                }
            ),
            500,
        )


@projects_bp.delete("/<project_id>")
@require_any_role(["manager", "hr"])
def delete_project(user_data, project_id):
    """Soft delete project"""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}

        service = ProjectService()
        success = service.delete_project(
            project_id=project_id, user_id=user["user_id"], user_role=user["role"]
        )

        if not success:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "PROJECT_NOT_FOUND",
                            "message": "Project not found or access denied",
                        }
                    }
                ),
                404,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Project deleted successfully. It will be permanently removed in 30 days.",
                    "data": {"project_id": project_id, "deleted": True},
                }
            ),
            200,
        )

    except Exception:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": "Failed to delete project",
                    }
                }
            ),
            500,
        )


@projects_bp.post("/<project_id>/restore")
@require_role("hr")
def restore_project(user_data, project_id):
    """Restore soft-deleted project (HR only)"""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}

        service = ProjectService()
        project = service.restore_project(
            project_id=project_id, user_id=user["user_id"], user_role=user["role"]
        )

        if not project:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "PROJECT_NOT_FOUND",
                            "message": "Project not found or not deleted",
                        }
                    }
                ),
                404,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Project restored successfully",
                    "data": project.model_dump(mode="json"),
                }
            ),
            200,
        )

    except Exception:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": "Failed to restore project",
                    }
                }
            ),
            500,
        )


@projects_bp.post("/personal")
@require_any_role(["hr", "manager", "staff"])
def get_or_create_personal_project(user_data):
    """
    Get or create the caller's personal project.
    - ID format: OWN-XXXXXX
    - type: 'personal'
    """
    try:
        owner_id = user_data["id"]
        # Use username from JWT if available, otherwise fall back to User {id}
        owner_name = user_data.get("username") or f"User {owner_id}"
        service = ProjectService()
        project = service.get_or_create_personal_project(
            owner_id=owner_id, owner_name=owner_name
        )
        return jsonify({"success": True, "data": project.model_dump(mode="json")}), 200
    except Exception as e:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": f"Failed to get/create personal project: {str(e)}",
                    }
                }
            ),
            500,
        )


@projects_bp.post("/<project_id>/members")
def service_add_member(project_id):
    """
    Service endpoint: add a member to a project if not exists.
    Auth: X-Service-Key or Authorization: Service <key>
    Body (minimal):
      { "user_id": str }
    Optional (for compatibility):
      { "user_id": str, "user_name": str, "role": "staff"|"manager" }
    - If user_name is omitted, defaults to "User {user_id}"
    - If role is omitted, defaults to "staff"
    """
    if not _service_key_valid():
        return (
            jsonify(
                {
                    "error": {
                        "code": "UNAUTHORIZED",
                        "message": "Invalid or missing service key",
                    }
                }
            ),
            401,
        )

    try:
        data = request.get_json() or {}
        user_id = data.get("user_id")

        if not user_id:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "INVALID_REQUEST",
                            "message": "user_id is required",
                        }
                    }
                ),
                400,
            )

        # Defaults for omitted fields
        user_name = data.get("user_name") or f"User {user_id}"
        role = str(data.get("role") or "staff").lower()

        service = ProjectService()
        added = service.add_member_if_not_exists(
            project_id=project_id,
            user_id=str(user_id),
            user_name=str(user_name),
            role=role,
        )
        return jsonify({"success": True, "data": {"added": added}}), 200

    except ValueError as e:
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}), 400
    except Exception:
        return (
            jsonify(
                {"error": {"code": "INTERNAL_ERROR", "message": "Failed to add member"}}
            ),
            500,
        )


@projects_bp.get("/<project_id>/validate-access")
def service_validate_access(project_id):
    """
    Service endpoint: validate if a user has access to a project and whether they are a member.
    Auth: X-Service-Key or Authorization: Service <key>
    Query params: user_id, user_role
    Returns: { has_access: bool, is_member: bool, project_type: str|None }
    """
    if not _service_key_valid():
        return (
            jsonify(
                {
                    "error": {
                        "code": "UNAUTHORIZED",
                        "message": "Invalid or missing service key",
                    }
                }
            ),
            401,
        )

    try:
        user_id = request.args.get("user_id")
        user_role = request.args.get("user_role")

        if not user_id or not user_role:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "INVALID_REQUEST",
                            "message": "user_id and user_role are required",
                        }
                    }
                ),
                400,
            )

        service = ProjectService()
        project = service.get_project_by_id(
            project_id=project_id, user_id=user_id, user_role=user_role
        )

        has_access = project is not None
        is_member = False
        project_type = None

        if project:
            project_type = getattr(project, "type", None)
            is_member = (project.owner_id == user_id) or any(
                m.user_id == user_id for m in project.members
            )

        return (
            jsonify(
                {
                    "success": True,
                    "data": {
                        "has_access": has_access,
                        "is_member": is_member,
                        "project_type": project_type or "unknown",
                    },
                }
            ),
            200,
        )

    except Exception:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": "Failed to validate access",
                    }
                }
            ),
            500,
        )


@projects_bp.get("/<project_id>/tasks")
@require_any_role(["hr", "manager", "staff"])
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
            project_id=project_id, user_id=user["user_id"], user_role=user["role"]
        )
        if not project:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "PROJECT_NOT_FOUND",
                            "message": "Project not found or access denied",
                        }
                    }
                ),
                404,
            )

        # Basic filtering by project id (be lenient to current tasks schema)
        # Basic filtering by project id (be lenient to current tasks schema)
        project_match = {"$or": [{"project_id": project_id}, {"project": project_id}]}
        conditions = [project_match]

        # Restrict visibility for staff: creator, owner, or in assigned_users
        role = str(user["role"]).lower()
        user_id = str(user["user_id"])
        if role == settings.role_staff:
            visibility = {
                "$or": [
                    {"ownerId": user_id},
                    {"creatorId": user_id},
                    {"assigned_users": {"$in": [user_id]}},
                ]
            }
            conditions.append(visibility)

        # Optional filters: assignee/status (kept simple)
        assigned_to = request.args.get("assigned_to")
        status = request.args.get("status")
        if assigned_to:
            conditions.append({"assigned_users": {"$in": [assigned_to]}})
        if status:
            conditions.append({"status": status})

        final_query = {"$and": conditions} if len(conditions) > 1 else conditions[0]

        cursor = service.tasks_collection.find(final_query, {"_id": 0})
        tasks = list(cursor)

        return jsonify({"success": True, "data": {"tasks": tasks}}), 200

    except Exception:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": "Failed to get project tasks",
                    }
                }
            ),
            500,
        )


@projects_bp.post("/internal/projects/personal/<user_id>/delete")
def service_delete_personal_project(user_id):
    """
    Service endpoint to delete (soft delete) a user's personal project.
    - Auth: X-Service-Key or Authorization: Service &lt;key&gt;
    - Behavior: Calls standard delete flow with HR privileges
    """
    if not _service_key_valid():
        return (
            jsonify(
                {
                    "error": {
                        "code": "UNAUTHORIZED",
                        "message": "Invalid or missing service key",
                    }
                }
            ),
            401,
        )
    try:
        service = ProjectService()
        # Personal projects now use random IDs (OWN-XXXXXX). Find by owner/type.
        doc = service.collection.find_one({"owner_id": user_id, "type": "personal"})
        if not doc:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "PROJECT_NOT_FOUND",
                            "message": "Personal project not found",
                        }
                    }
                ),
                404,
            )

        project_id = doc.get("project_id")

        success = service.delete_project(
            project_id=project_id,
            user_id=user_id,
            user_role=settings.role_hr,  # Elevate to HR for system-initiated deletion
        )
        if not success:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "PROJECT_NOT_FOUND",
                            "message": "Personal project not found or cannot be deleted",
                        }
                    }
                ),
                404,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Personal project deletion initiated",
                    "data": {"project_id": project_id},
                }
            ),
            200,
        )

    except Exception:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": "Failed to delete personal project",
                    }
                }
            ),
            500,
        )


@projects_bp.post("/<project_id>/members/by-ids")
@require_any_role(["hr", "manager", "staff"])
def add_members_by_ids(user_data, project_id):
    """
    Simple user-facing endpoint to add one or more members by user_id only.

    SECURITY WARNING (for demo/school usage):
    - This endpoint allows any authenticated user who can access the project to add other users as members.
    - In production, you should restrict this to project owners/managers or keep it as a service-to-service endpoint.

    Request body:
      {
        "user_ids": ["U1", "U2", ...],          # required, non-empty list of strings
        "default_role": "staff" | "manager"     # optional (default: "staff")
      }

    Response:
      {
        "success": true,
        "message": "Processed members",
        "data": {
          "added_count": &lt;int&gt;,
          "results": [
            { "user_id": "U1", "added": true|false },
            ...
          ],
          "role_used": "staff" | "manager"
        }
      }
    """
    try:
        # Parse and validate payload
        payload = request.get_json() or {}
        user_ids = payload.get("user_ids")
        default_role = str(payload.get("default_role", "staff")).lower()

        if not isinstance(user_ids, list) or len(user_ids) == 0:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "INVALID_REQUEST",
                            "message": "user_ids (non-empty array) is required",
                        }
                    }
                ),
                400,
            )

        if default_role not in {"staff", "manager"}:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "INVALID_REQUEST",
                            "message": "default_role must be 'staff' or 'manager'",
                        }
                    }
                ),
                400,
            )

        # Caller info (JWT already validated by decorator)
        caller = {"user_id": user_data["id"], "role": user_data["role"]}

        service = ProjectService()

        # Minimal access check: caller must be able to access the project
        project = service.get_project_by_id(
            project_id=project_id, user_id=caller["user_id"], user_role=caller["role"]
        )
        if not project:
            return (
                jsonify(
                    {
                        "error": {
                            "code": "PROJECT_NOT_FOUND",
                            "message": "Project not found or access denied",
                        }
                    }
                ),
                404,
            )

        results = []
        added_count = 0

        for raw_uid in user_ids:
            uid = str(raw_uid).strip()
            if not uid:
                results.append(
                    {"user_id": str(raw_uid), "added": False, "error": "empty_user_id"}
                )
                continue

            try:
                # Auto-generate a display name; in real app, fetch from Users service
                user_name = f"User {uid}"
                added = service.add_member_if_not_exists(
                    project_id=project_id,
                    user_id=uid,
                    user_name=user_name,
                    role=default_role,
                )
                results.append({"user_id": uid, "added": added})
                if added:
                    added_count += 1
            except ValueError as e:
                # Personal projects or invalid role errors surface here
                return (
                    jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}),
                    400,
                )
            except Exception:
                # Continue processing other IDs but record the error for this one
                results.append(
                    {"user_id": uid, "added": False, "error": "internal_error"}
                )
                continue

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Processed members",
                    "data": {
                        "added_count": added_count,
                        "results": results,
                        "role_used": default_role,
                    },
                }
            ),
            200,
        )

    except Exception:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": "Failed to add members",
                    }
                }
            ),
            500,
        )


@projects_bp.post("/internal/cleanup-duplicate-personal-projects")
def service_cleanup_duplicate_personal_projects():
    """
    Service endpoint to clean up duplicate personal projects.
    - Auth: X-Service-Key or Authorization: Service <key>
    """
    if not _service_key_valid():
        return (
            jsonify(
                {
                    "error": {
                        "code": "UNAUTHORIZED",
                        "message": "Invalid or missing service key",
                    }
                }
            ),
            401,
        )
    try:
        from services.project_service import ProjectService

        service = ProjectService()
        stats = service.cleanup_duplicate_personal_projects()
        return (
            jsonify(
                {
                    "success": True,
                    "message": "Duplicate personal projects cleanup completed",
                    "data": stats,
                }
            ),
            200,
        )
    except Exception as e:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": f"Failed to cleanup duplicate personal projects: {str(e)}",
                    }
                }
            ),
            500,
        )


@projects_bp.get("/internal/verify-single-personal-project/<user_id>")
def service_verify_single_personal_project(user_id):
    """
    Service endpoint to verify that a user has exactly one personal project.
    - Auth: X-Service-Key or Authorization: Service <key>
    """
    if not _service_key_valid():
        return (
            jsonify(
                {
                    "error": {
                        "code": "UNAUTHORIZED",
                        "message": "Invalid or missing service key",
                    }
                }
            ),
            401,
        )
    try:
        from services.project_service import ProjectService

        service = ProjectService()
        is_valid = service.verify_single_personal_project(user_id)
        return (
            jsonify(
                {
                    "success": True,
                    "data": {
                        "user_id": user_id,
                        "has_single_personal_project": is_valid,
                    },
                }
            ),
            200,
        )
    except Exception as e:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": f"Failed to verify personal project: {str(e)}",
                    }
                }
            ),
            500,
        )


@projects_bp.get("/<project_id>/calendar-workload")
@require_any_role(["hr", "manager", "staff"])
def get_project_workload_calendar(user_data, project_id):
    """
    Get workload calendar data showing task counts per user per date.
    Includes project tasks, subtasks, and recurring tasks.

    Query params:
      - start_date: Start date in ISO format (YYYY-MM-DD) - optional
      - end_date: End date in ISO format (YYYY-MM-DD) - optional
    If dates not provided, defaults to current month +/- 6 months
    """
    try:
        from datetime import datetime, timedelta

        user = {"user_id": user_data["id"], "role": user_data["role"]}

        # Get date range from query params or use defaults
        start_date = request.args.get("start_date")
        end_date = request.args.get("end_date")

        if not start_date or not end_date:
            # Default to 6 months before and after current date
            now = datetime.now()
            start = now - timedelta(days=180)
            end = now + timedelta(days=180)
            start_date = start.strftime("%Y-%m-%d")
            end_date = end.strftime("%Y-%m-%d")

        service = ProjectService()
        calendar_data = service.get_project_calendar_data(
            project_id=project_id,
            user_id=user["user_id"],
            user_role=user["role"],
            start_date=start_date,
            end_date=end_date,
        )

        # Transform to frontend-expected format
        team_members = []
        for member in calendar_data["members"]:
            team_members.append(
                {"user_id": member["user_id"], "user_name": member["user_name"]}
            )

        # Flatten calendar_data to task_counts list
        task_counts = []
        for date, users in calendar_data["calendar_data"].items():
            for user_id, count in users.items():
                # Get user name from members
                user_name = next(
                    (
                        m["user_name"]
                        for m in calendar_data["members"]
                        if m["user_id"] == user_id
                    ),
                    f"User {user_id}",
                )
                task_counts.append(
                    {
                        "user_id": user_id,
                        "user_name": user_name,
                        "count": count,
                        "date": date,
                    }
                )

        response_data = {"team_members": team_members, "task_counts": task_counts}

        return jsonify({"success": True, "data": response_data}), 200

    except ValueError as e:
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}), 400
    except Exception as e:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": f"Failed to get calendar data: {str(e)}",
                    }
                }
            ),
            500,
        )


@projects_bp.delete("/<project_id>/members/<member_id>")
@require_any_role(["manager", "hr"])
def remove_member(user_data, project_id, member_id):
    """Remove a member from a project"""
    try:
        user = {"user_id": user_data["id"], "role": user_data["role"]}
        
        import logging
        logger = logging.getLogger(__name__)
        logger.info(f"🔴 DELETE /projects/{project_id}/members/{member_id} - user: {user}")

        service = ProjectService()
        success = service.remove_member(
            project_id=project_id,
            member_id=member_id,
            user_id=user["user_id"],
            user_role=user["role"],
        )
        
        logger.info(f"🟢 Service returned success={success}")

        if not success:
            logger.warning(f"🟡 remove_member returned False for project {project_id}, member {member_id}")
            return (
                jsonify(
                    {
                        "error": {
                            "code": "OPERATION_FAILED",
                            "message": "Failed to remove member from project",
                        }
                    }
                ),
                400,
            )

        logger.info(f"✅ Member {member_id} successfully removed from project {project_id}")
        return (
            jsonify(
                {
                    "success": True,
                    "message": "Member removed from project successfully",
                    "data": {"project_id": project_id, "member_id": member_id},
                }
            ),
            200,
        )

    except ValueError as e:
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f"❌ ValueError: {str(e)}")
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(e)}}), 400
    except Exception as e:
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": f"Failed to remove member: {str(e)}",
                    }
                }
            ),
            500,
        )

