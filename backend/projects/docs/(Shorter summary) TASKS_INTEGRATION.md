# Projects ↔ Tasks Integration API (Projects Service)

This document specifies the minimal endpoints and behavior the Tasks service and Frontend can rely on, without changing the Tasks backend.

- Source files:
  - Projects model: backend/projects/models/project.py
  - Projects service: backend/projects/services/project_service.py
  - Projects routes: backend/projects/routes/projects.py
  - Config: backend/projects/config.py

## Environment

Configure the Projects service with:

- SERVICE_API_KEY: Random secret string for service-to-service calls from Tasks
- MONGODB_URI, MONGODB_DB: Existing Mongo configuration

Example .env
SERVICE_API_KEY=replace-with-long-random-string
MONGODB_URI=mongodb://admin:admin123@mongodb:27017/fairprice_db?authSource=admin
MONGODB_DB=fairprice_db

## Data Model Notes

Project fields (relevant)
- project_id: string (example: PRJ-XXXXXX or OWN-XXXXXX)
- type: "regular" or "personal" (default "regular")
- owner_id, owner_name
- members: [{ user_id, user_name, role: "staff"|"manager" }]
- deleted flags/dates (soft delete)

Rules
- Personal projects:
  - ID = OWN-XXXXXX
  - type = "personal"
  - Only the owner (and HR) can access
  - No members can be added
  - Owner can CRU but cannot delete (HR can delete)

## Endpoints

Base prefix: /api/projects

Auth headers
- User endpoints: Authorization: Bearer <jwt> (Supabase JWT)
- Service endpoints (from Tasks backend): one of
  - X-Service-Key: <SERVICE_API_KEY>
  - Authorization: Service <SERVICE_API_KEY>

### 1) Get/Create personal project (User)

POST /api/projects/personal

- Creates the caller’s personal project if it doesn’t exist; otherwise returns it
- Access: hr, manager, staff (via JWT)

Response 200
{
  "success": true,
  "data": {
    "project_id": "OWN-XXXXXX",
    "type": "personal",
    ...
  }
}

curl example
curl -X POST http://localhost:5000/api/projects/personal \
  -H "Authorization: Bearer $JWT"

### 2) Validate access (Service)

GET /api/projects/{project_id}/validate-access?user_id=...&user_role=...

- Validates whether a user has access to a project and whether they are a member
- Access: Service key only (from Tasks)

Response 200
{
  "success": true,
  "data": {
    "has_access": true|false,
    "is_member": true|false,
    "project_type": "regular"|"personal"|"unknown"
  }
}

curl example
curl "http://localhost:5000/api/projects/PRJ-ABC123/validate-access?user_id=U1&user_role=manager" \
  -H "X-Service-Key: $SERVICE_API_KEY"

### 3) Add member to project (Service)

POST /api/projects/{project_id}/members
Body: { "user_id": "...", "user_name": "...", "role": "staff"|"manager" }

- Idempotent add; returns added=false if already a member
- Rejects personal projects
- Access: Service key only (from Tasks)

Response 200
{
  "success": true,
  "data": { "added": true|false }
}

curl example
curl -X POST http://localhost:5000/api/projects/PRJ-ABC123/members \
  -H "X-Service-Key: $SERVICE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{ "user_id": "U2", "user_name": "Jane", "role": "staff" }'

### 4) List tasks in a project (User)

GET /api/projects/{project_id}/tasks
Optional query params: assigned_to=USER_ID, status=...

- Validates caller’s access to the project
- Reads tasks directly from the shared MongoDB (no dependency on Tasks HTTP API)
- Access: hr, manager, staff (via JWT)

Response 200
{
  "success": true,
  "data": { "tasks": [ ... ] }
}

curl example
curl "http://localhost:5000/api/projects/PRJ-ABC123/tasks?assigned_to=U2" \
  -H "Authorization: Bearer $JWT"

### 5) Delete a personal project (Service - cleanup hook)

POST /api/projects/internal/projects/personal/{user_id}/delete

- Soft deletes the user’s personal project
- Intended to be called when a user account is deleted
- Elevates to HR internally for permission
- Access: Service key only

Response 200
{
  "success": true,
  "message": "Personal project deletion initiated",
  "data": { "project_id": "OWN-XXXXXX" }
}

curl example
curl -X POST http://localhost:5000/api/projects/internal/projects/personal/USER123/delete \
  -H "X-Service-Key: $SERVICE_API_KEY"

## Frontend flow (simple)

- On login:
  - POST /api/projects/personal to ensure personal project exists
- On project page:
  - GET /api/projects/{project_id}/tasks
  - Use query params for filtering (assigned_to, status)

## Tasks service integration (minimal)

- When creating or updating a task:
  - Validate project access for the actor:
    - GET /api/projects/{project_id}/validate-access?user_id=...&user_role=...
  - If assigning a user to the task:
    - POST /api/projects/{project_id}/members with that user (idempotent)
- No need to update project with task IDs; tasks should store project_id (or project)

## Security considerations

- Keep SERVICE_API_KEY secret (env only)
- Service endpoints return 401 if key is missing/invalid
- Personal projects cannot have members and cannot be deleted by the owner
## New (User) Endpoint: Add members by user IDs (simple, demo)

- Method/Path: POST /api/projects/{project_id}/members/by-ids
- Who: hr, manager, staff (JWT)
- Body:
{
  "user_ids": ["U1", "U2", "U3"],
  "default_role": "staff"  // optional, "staff" | "manager" (default: "staff")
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

Notes
- Implementation: [def add_members_by_ids()](backend/projects/routes/projects.py:431)
- Access check uses [def get_project_by_id()](backend/projects/services/project_service.py:168) so caller must be able to access the project.
- Idempotent add enforced by [def add_member_if_not_exists()](backend/projects/services/project_service.py:207) (checks on user_id).
- For school/demo simplicity only. In production, restrict who can add members (owner/manager) or keep it service-to-service.

curl example
curl -X POST "http://localhost:5000/api/projects/PRJ-ABC123/members/by-ids" \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{ "user_ids": ["U1","U2"], "default_role": "staff" }'