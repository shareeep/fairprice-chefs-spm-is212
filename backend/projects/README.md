# Projects Service (backend/projects)

This document summarizes the HTTP routes and behaviors of the Projects service. Primary routes are implemented in [`routes/projects.py`](backend/projects/routes/projects.py), with domain logic in [`services/project_service.py`](backend/projects/services/project_service.py). Additional docs are available under [`backend/projects/docs`](backend/projects/docs/FULL_PROJECTS_API.md).

Overview

- Purpose: Manage projects (CRUD), access control, membership, and project-scoped utilities (tasks listing, workload calendar).
- Tech: Flask (Blueprint), role-based decorators, MongoDB.
- Key modules:
  - [`app.py`](backend/projects/app.py)
  - [`routes/projects.py`](backend/projects/routes/projects.py)
  - [`services/project_service.py`](backend/projects/services/project_service.py)
  - [`models/project.py`](backend/projects/models/project.py)
  - [`utils/db.py`](backend/projects/utils/db.py)
  - Auth helpers: [`auth_helper.py`](backend/projects/auth_helper.py), [`supabase_auth.py`](backend/projects/supabase_auth.py)
- Additional documentation:
  - [`FULL_PROJECTS_API.md`](backend/projects/docs/FULL_PROJECTS_API.md)
  - [`SIMPLE_AUTH_INTEGRATION.md`](backend/projects/docs/SIMPLE_AUTH_INTEGRATION.md)
  - [`SERVICE_KEY_USAGE.md`](backend/projects/docs/SERVICE_KEY_USAGE.md)
  - [`(Shorter summary) TASKS_INTEGRATION.md`](backend/projects/docs/(Shorter summary) TASKS_INTEGRATION.md)

Authentication and Authorization

- User endpoints require a valid JWT; decorators: require_any_role(["hr","manager","staff"]) or require_role("hr").
- Service-to-service endpoints require a static API key:
  - Provide via one of:
    - X-Service-Key: <key>
    - X-Service-Token: <key>
    - Authorization: Service <key>
  - Validation implemented in [`routes/projects.py`](backend/projects/routes/projects.py)

Environment and Settings

- Settings via [`config.py`](backend/projects/config.py), including:
  - service_api_key (for service endpoints)
  - role strings (hr/manager/staff)
  - pagination defaults and limits

Data Stores

- Projects collection (schema handled by Pydantic models; supports legacy fields)
- Tasks collection is read directly for project-scoped queries (no HTTP coupling)
- MongoDB connection handled in service utilities

Routes (User-facing; JWT required)

- POST /projects
  - Access: manager, hr
  - Purpose: Create a project (name required; description optional)
  - Body: { "name": string, "description"?: string }
  - Response:
    - 201 { success: true, message: "Project created successfully" }
    - 400 validation error
    - 500 on failure

- GET /projects
  - Access: hr, manager, staff
  - Query:
    - status?: string
    - include_deleted?: "true" (hr only)
    - page?: number
    - limit?: number
  - Purpose: Paginated list of accessible projects
  - Response 200:
    - {
        "success": true,
        "data": {
          "projects": [ ...normalized items... ],
          "pagination": { page, limit, totalPages, totalItems }
        }
      }

- GET /projects/<project_id>
  - Access: hr, manager, staff
  - Purpose: Get single project with tasks for that project
  - Staff visibility: tasks where user is creator/owner/assignee
  - Response 200: { success: true, data: { ...project..., tasks: [...] } }
  - 404 if not found/access denied

- PUT /projects/<project_id>
  - Access: manager, hr
  - Purpose: Update project details (validated by [`models/project.py`](backend/projects/models/project.py))
  - Response 200: { success: true, message, data: updatedProject }
  - 404 if not found/access denied

- DELETE /projects/<project_id>
  - Access: manager, hr
  - Purpose: Soft delete (with permanent removal scheduled later)
  - Response 200: { success: true, message, data: { project_id, deleted: true } }

- POST /projects/<project_id>/restore
  - Access: hr
  - Purpose: Restore soft-deleted project
  - Response 200: { success: true, message, data: project }

- POST /projects/personal
  - Access: hr, manager, staff
  - Purpose: Get or create the caller’s personal project
  - Response 200: { success: true, data: project }

- GET /projects/<project_id>/tasks
  - Access: hr, manager, staff
  - Purpose: List project tasks from shared DB
  - Staff visibility: creator/owner/assignee only
  - Filters: assigned_to, status (optional)
  - Response 200: { success: true, data: { tasks: [...] } }

- GET /projects/<project_id>/calendar-workload
  - Access: hr, manager, staff
  - Purpose: Workload calendar (task counts per user per date, incl. subtasks and recurring)
  - Query: start_date?, end_date? (default: current month ± 6 months)
  - Response 200: { success: true, data: { team_members, task_counts } }

- DELETE /projects/<project_id>/members/<member_id>
  - Access: manager, hr
  - Purpose: Remove a member from a project
  - Response 200: { success: true, message, data: { project_id, member_id } }

Routes (Service-to-service; API key required)

- POST /projects/<project_id>/members
  - Purpose: Add a member if absent
  - Body: { "user_id": string, "user_name"?: string, "role"?: "staff"|"manager" }
  - Defaults: user_name = "User <id>", role = "staff"
  - Response 200: { success: true, data: { added: boolean } }

- GET /projects/<project_id>/validate-access
  - Query: user_id, user_role
  - Purpose: Validate if user has access and is a member
  - Response 200:
    {
      "success": true,
      "data": {
        "has_access": boolean,
        "is_member": boolean,
        "project_type": "regular"|"personal"|"unknown"
      }
    }

- POST /projects/internal/projects/personal/<user_id>/delete
  - Purpose: Soft-delete a user’s personal project (HR privilege used internally)
  - Response 200: { success: true, message, data: { project_id } }

- POST /projects/internal/cleanup-duplicate-personal-projects
  - Purpose: Cleanup duplicates across personal projects
  - Response 200: { success: true, message, data: stats }

- GET /projects/internal/verify-single-personal-project/<user_id>
  - Purpose: Verify a user has exactly one personal project
  - Response 200: { success: true, data: { user_id, has_single_personal_project } }

Notes and Behavior

- Schema leniency:
  - Project IDs may appear under "project" or "project_id" (tasks queries accommodate both).
  - Members may be arrays of strings or objects; both forms are handled.
- Staff visibility:
  - Staff users can only see tasks where they are creator, owner, or in assigned_users.
- Personal projects:
  - Type "personal" with randomized IDs (OWN-XXXXXX). Service provides helpers to create/validate/cleanup.

Example Requests

```bash
# Create project (manager/hr)
curl -s -X POST http://localhost:5703/projects \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"name":"HR Improvements","description":"Process automation"}'

# List projects (staff/hr/manager)
curl -s "http://localhost:5703/projects?page=1&limit=20&status=active" \
  -H "Authorization: Bearer <JWT>"

# Add member via service key
curl -s -X POST http://localhost:5703/projects/PRJ-123/members \
  -H "X-Service-Key: <SERVICE_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"user_id":"U42","role":"staff"}'

# Validate access (service key)
curl -s "http://localhost:5703/projects/PRJ-123/validate-access?user_id=U42&user_role=staff" \
  -H "Authorization: Service <SERVICE_KEY>"
```

References

- Routes: [`routes/projects.py`](backend/projects/routes/projects.py)
- Models: [`models/project.py`](backend/projects/models/project.py)
- Service layer: [`services/project_service.py`](backend/projects/services/project_service.py)
- Auth helpers: [`auth_helper.py`](backend/projects/auth_helper.py)
- Docs:
  - [`FULL_PROJECTS_API.md`](backend/projects/docs/FULL_PROJECTS_API.md)
  - [`SIMPLE_AUTH_INTEGRATION.md`](backend/projects/docs/SIMPLE_AUTH_INTEGRATION.md)
  - [`SERVICE_KEY_USAGE.md`](backend/projects/docs/SERVICE_KEY_USAGE.md)
  - [`(Shorter summary) TASKS_INTEGRATION.md`](backend/projects/docs/(Shorter summary) TASKS_INTEGRATION.md)