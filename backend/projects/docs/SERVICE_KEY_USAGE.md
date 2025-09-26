# Service-to-Service Auth (Projects ↔ Tasks)

Purpose (why a service key)
- Backend-to-backend calls do not have a user’s JWT. The Tasks service sometimes needs to validate project access or add members on behalf of the system, not a logged-in user.
- We must prevent browsers/end users from calling these system endpoints directly using their JWT.
- The SERVICE_API_KEY is a simple shared secret that protects only these backend-only endpoints. User-facing endpoints remain protected by JWT + role checks.

What uses the service key (backend-only endpoints)
- Validate a user’s access to a project (no JWT):
  - [service_validate_access()](../../projects/routes/projects.py:293)
  - GET /api/projects/{project_id}/validate-access?user_id=...&user_role=...
- Idempotently add a member when assigning a task:
  - [service_add_member()](../../projects/routes/projects.py:256)
  - POST /api/projects/{project_id}/members
- Cleanup a user’s personal project when the account is deleted:
  - [service_delete_personal_project()](../../projects/routes/projects.py:381)
  - POST /api/projects/internal/projects/personal/{user_id}/delete

What remains JWT-based (frontend)
- Listing projects, getting a project, getting project tasks, create/update/delete/restore project
- These automatically validate access via JWT and [Project.can_access()](../../projects/models/project.py:66) through [ProjectService.get_project_by_id()](../../projects/services/project_service.py:164)

Environment setup (Tasks service)
- Required in Tasks process:
  - SERVICE_API_KEY=<same value configured in Projects service>
  - PROJECTS_BASE_URL=http://localhost:5000/api/projects  (adjust per env)

Headers (Tasks → Projects)
- Use either:
  - X-Service-Key: <SERVICE_API_KEY>
  - Authorization: Service <SERVICE_API_KEY>

Typical usage from Tasks

1) Validate actor’s access before task operations
- Request:
  - GET {PROJECTS_BASE_URL}/{project_id}/validate-access?user_id={ACTOR_ID}&user_role={ACTOR_ROLE}
  - Headers: X-Service-Key: {SERVICE_API_KEY}
- Response:
  - { "success": true, "data": { "has_access": bool, "is_member": bool, "project_type": "regular"|"personal"|"unknown" } }
- Logic:
  - If has_access is false → deny/abort
  - If project_type is "personal" and you are trying to assign anyone other than the owner → reject (no members allowed)

2) Ensure each assignee is a project member (idempotent)
- Request:
  - POST {PROJECTS_BASE_URL}/{project_id}/members
  - Headers: X-Service-Key: {SERVICE_API_KEY}, Content-Type: application/json
  - Body: { "user_id": "U2", "user_name": "Jane", "role": "staff" }
- Response:
  - { "success": true, "data": { "added": true|false } }
- Notes:
  - Returns 400 for personal projects (cannot add members)
  - Safe to call repeatedly (added=false if already a member)

3) Cleanup personal project on user deletion
- Request:
  - POST {PROJECTS_BASE_URL}/internal/projects/personal/{user_id}/delete
  - Headers: X-Service-Key: {SERVICE_API_KEY}
- Response:
  - { "success": true, "message": "...", "data": { "project_id": "PERSONAL-{user_id}" } }

Minimal Python examples (Tasks service)

Validate access:
- import os, requests
- base = os.environ["PROJECTS_BASE_URL"]
- key = os.environ["SERVICE_API_KEY"]
- r = requests.get(f"{base}/{project_id}/validate-access", params={"user_id": actor_id, "user_role": actor_role}, headers={"X-Service-Key": key})
- data = r.json()["data"]
- if not data["has_access"]:
-     raise PermissionError("Actor has no access to project")

Add member (idempotent):
- r = requests.post(f"{base}/{project_id}/members", json={"user_id": assignee_id, "user_name": assignee_name, "role": "staff"}, headers={"X-Service-Key": key})
- if r.status_code == 400:
-     # Likely personal project or bad role; handle accordingly
-     raise ValueError(r.json())
- added = r.json()["data"]["added"]

Cleanup personal project:
- requests.post(f"{base}/internal/projects/personal/{user_id}/delete", headers={"X-Service-Key": key})

Curl examples

Validate access:
- curl "http://localhost:5000/api/projects/PRJ-123/validate-access?user_id=U1&user_role=manager" -H "X-Service-Key: $SERVICE_API_KEY"

Add member:
- curl -X POST "http://localhost:5000/api/projects/PRJ-123/members" -H "X-Service-Key: $SERVICE_API_KEY" -H "Content-Type: application/json" -d '{ "user_id": "U2", "user_name": "Jane", "role": "staff" }'

Cleanup:
- curl -X POST "http://localhost:5000/api/projects/internal/projects/personal/U1/delete" -H "X-Service-Key: $SERVICE_API_KEY"