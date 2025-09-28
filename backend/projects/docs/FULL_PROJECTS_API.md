# Projects Service API (Simple Guide)

Base URL
- Local dev: http://localhost:5000/api/projects

Authentication
- User endpoints (frontend): Authorization: Bearer <JWT> (Supabase session)
- Service endpoints (backend-to-backend): 
  - X-Service-Key: <SERVICE_API_KEY> or
  - Authorization: Service <SERVICE_API_KEY>

Environment
- SERVICE_API_KEY must be set in Projects service (.env)

Roles
- hr: full access to all projects
- manager: own projects + membership projects + personal project
- staff: membership projects + personal project

Personal Projects
- ID: OWN-XXXXXX
- type: personal
- Only owner and HR can access
- Cannot add members
- Owner can CRU but cannot delete (HR can delete)

------------------------------------------------------------

1) Create a Project
- Method/Path: POST /api/projects
- Who: manager, hr (user JWT)
- Body:
{
  "name": "My Project",
  "description": "Optional"
}
- Response (201):
{
  "success": true,
  "message": "Project created successfully"
}
- Usage: frontend when a manager/HR creates a new project

curl:
curl -X POST http://localhost:5000/api/projects ^
  -H "Authorization: Bearer %JWT%" ^
  -H "Content-Type: application/json" ^
  -d "{ \"name\": \"My Project\", \"description\": \"Optional\" }"

------------------------------------------------------------

2) List My Projects
- Method/Path: GET /api/projects?status=active&page=1&limit=20
- Who: hr, manager, staff (user JWT)
- Response (200):
{
  "success": true,
  "data": {
    "projects": [ ...only what caller can access... ],
    "pagination": { "page": 1, "limit": 20, "total": 3, "pages": 1 }
  }
}
- Behavior:
  - hr: all projects
  - manager: owns + member + personal
  - staff: member + personal
- Usage:
  - frontend: project list page
  - task create dialogs (show all projects the user can choose from)

curl:
curl "http://localhost:5000/api/projects?page=1&limit=50" ^
  -H "Authorization: Bearer %JWT%"

------------------------------------------------------------

3) Get One Project
- Method/Path: GET /api/projects/{project_id}
- Who: hr, manager, staff (user JWT)
- Response (200):
{
  "success": true,
  "data": { "project_id": "...", "name": "...", ... }
}
- Access is validated automatically by backend
- Usage: frontend project details page

curl:
curl "http://localhost:5000/api/projects/PRJ-ABC123" ^
  -H "Authorization: Bearer %JWT%"

------------------------------------------------------------

4) Update Project
- Method/Path: PUT /api/projects/{project_id}
- Who: manager (if owner), hr (user JWT)
- Body (any subset):
{
  "name": "New Name",
  "description": "New description"
}
- Response (200):
{
  "success": true,
  "message": "Project updated successfully",
  "data": { ...updated project... }
}

curl:
curl -X PUT "http://localhost:5000/api/projects/PRJ-ABC123" ^
  -H "Authorization: Bearer %JWT%" ^
  -H "Content-Type: application/json" ^
  -d "{ \"name\": \"New Name\" }"

------------------------------------------------------------

5) Delete Project (soft delete)
- Method/Path: DELETE /api/projects/{project_id}
- Who: manager (if owner), hr (user JWT)
- Response (200):
{
  "success": true,
  "message": "Project deleted successfully. It will be permanently removed in 30 days.",
  "data": { "project_id": "PRJ-ABC123", "deleted": true }
}
- Personal projects: cannot be deleted by owner (only HR)

curl:
curl -X DELETE "http://localhost:5000/api/projects/PRJ-ABC123" ^
  -H "Authorization: Bearer %JWT%"

------------------------------------------------------------

6) Restore Deleted Project
- Method/Path: POST /api/projects/{project_id}/restore
- Who: hr (user JWT)
- Response (200):
{
  "success": true,
  "message": "Project restored successfully",
  "data": { ...project... }
}

curl:
curl -X POST "http://localhost:5000/api/projects/PRJ-ABC123/restore" ^
  -H "Authorization: Bearer %JWT%"

------------------------------------------------------------

7) Ensure/Get Personal Project
- Method/Path: POST /api/projects/personal
- Who: hr, manager, staff (user JWT)
- Response (200):
{
  "success": true,
  "data": { "project_id": "PERSONAL-<user_id>", "type": "personal", ... }
}
- Usage: frontend call once after login to ensure personal project exists

curl:
curl -X POST "http://localhost:5000/api/projects/personal" ^
  -H "Authorization: Bearer %JWT%"

------------------------------------------------------------

8) Get Tasks in a Project (simple proxy)
- Method/Path: GET /api/projects/{project_id}/tasks?assigned_to=USER_ID&status=to_do
- Who: hr, manager, staff (user JWT)
- Response (200):
{
  "success": true,
  "data": { "tasks": [ ... ] }
}
- Behavior:
  - Validates access
  - Reads from shared Mongo DB (no Tasks HTTP dependency)
- Usage: frontend project page task listing

curl:
curl "http://localhost:5000/api/projects/PRJ-ABC123/tasks?assigned_to=U2" ^
  -H "Authorization: Bearer %JWT%"

------------------------------------------------------------
Service Endpoints (for Tasks backend; require SERVICE_API_KEY)
See ./SERVICE_KEY_USAGE.md for rationale and usage examples.

9) Validate Access (service)
- Method/Path: GET /api/projects/{project_id}/validate-access?user_id=...&user_role=...
- Who: Tasks service (service key)
- Response (200):
{
  "success": true,
  "data": { "has_access": true|false, "is_member": true|false, "project_type": "regular"|"personal"|"unknown" }
}
- Usage in Tasks:
  - Before creating/updating/deleting a task to confirm actor’s permissions without user JWT

curl:
curl "http://localhost:5000/api/projects/PRJ-ABC123/validate-access?user_id=U1&user_role=manager" ^
  -H "X-Service-Key: %SERVICE_API_KEY%"

------------------------------------------------------------

10) Add Member (service, idempotent)
- Method/Path: POST /api/projects/{project_id}/members
- Who: Tasks service (service key)
- Body:
{ "user_id": "U2", "user_name": "Jane", "role": "staff" }
- Response (200):
{ "success": true, "data": { "added": true|false } }
- Behavior:
  - Rejects personal projects (400)
  - Safe to call multiple times; returns added=false if already a member
- Usage in Tasks:
  - When assigning a user to a task, ensure they are on the project team

curl:
curl -X POST "http://localhost:5000/api/projects/PRJ-ABC123/members" ^
  -H "X-Service-Key: %SERVICE_API_KEY%" ^
  -H "Content-Type: application/json" ^
  -d "{ \"user_id\": \"U2\", \"user_name\": \"Jane\", \"role\": \"staff\" }"

------------------------------------------------------------

11) Delete a User’s Personal Project (service cleanup)
- Method/Path: POST /api/projects/internal/projects/personal/{user_id}/delete
- Who: system hook / Tasks (service key)
- Response (200):
{
  "success": true,
  "message": "Personal project deletion initiated",
  "data": { "project_id": "PERSONAL-<user_id>" }
}
- Usage in Tasks or user service:
  - When a user account is deleted

curl:
curl -X POST "http://localhost:5000/api/projects/internal/projects/personal/U1/delete" ^
  -H "X-Service-Key: %SERVICE_API_KEY%"

------------------------------------------------------------

Typical Flows

Frontend
- On login:
  - POST /api/projects/personal (ensure personal project exists) if not create personal project.
- Global “Create Task” dialog:
  - GET /api/projects (fetch all projects user can select, that user has been added to.)
- Project page:
  - GET /api/projects/{id} (load details)
  - GET /api/projects/{id}/tasks?assigned_to=...&status=... (list tasks with filters)

Tasks Backend
- Create/Update task:
  - GET /api/projects/{id}/validate-access?user_id=...&user_role=... (confirm rights)
  - POST /api/projects/{id}/members for each assignee (idempotent)
- Delete task:
  - (optional) Validate actor via validate-access
- Cleanup on user deletion:
  - POST /api/projects/internal/projects/personal/{user_id}/delete

------------------------------------------------------------

References in codebase
- Model/rules: backend/projects/models/project.py
- Service logic: backend/projects/services/project_service.py
- Routes/endpoints: backend/projects/routes/projects.py
- Mongo/db: backend/projects/utils/db.py
- Tasks integration doc: backend/projects/docs/TASKS_INTEGRATION.md
------------------------------------------------------------

12) Add Members by IDs (User — simple endpoint for school/demo)
- Method/Path: POST /api/projects/{project_id}/members/by-ids
- Who: hr, manager, staff (user JWT)
- Body (JSON):
{
  "user_ids": ["U1", "U2", "U3"],
  "default_role": "staff" // optional, "staff" | "manager" (default: "staff")
}
- Response (200):
{
  "success": true,
  "message": "Processed members",
  "data": {
    "added_count": 2,
    "results": [
      { "user_id": "U1", "added": true },
      { "user_id": "U2", "added": false },
      { "user_id": "U3", "added": true }
    ],
    "role_used": "staff"
  }
}

Behavior
- Access check: Validates the calling user can access the project via [def get_project_by_id()](backend/projects/services/project_service.py:168).
- Idempotent add per user_id via [def add_member_if_not_exists()](backend/projects/services/project_service.py:207).
- Endpoint implementation: [def add_members_by_ids()](backend/projects/routes/projects.py:431).

Security warning (important)
- This is a simplified, user-facing endpoint intended for school/demo scenarios.
- It allows any authenticated user who can access a project to add other users as members.
- For production, restrict to project owners/managers, or use the service-only endpoint [def service_add_member()](backend/projects/routes/projects.py:269).

curl example (Windows CMD caret escaping)
curl -X POST "http://localhost:5000/api/projects/PRJ-ABC123/members/by-ids" ^
  -H "Authorization: Bearer %JWT%" ^
  -H "Content-Type: application/json" ^
  -d "{ \"user_ids\": [\"U1\", \"U2\"], \"default_role\": \"staff\" }"