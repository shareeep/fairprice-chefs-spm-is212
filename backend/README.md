Backend (FastAPI) - Projects Feature Slice

Overview
This backend slice implements two user stories without any real database or Supabase integration:
- View Applicable Projects (SCRUM-23)
- Delete Projects (SCRUM-25)

It is database-agnostic and uses an in-memory mock repository so you can develop and test now, then swap in MongoDB/Supabase later with minimal changes. Key entrypoints:
- App factory: [create_app()](backend/app/main.py:6)
- Endpoints: [list_user_projects()](backend/app/api/v1/endpoints/projects.py:12), [delete_project()](backend/app/api/v1/endpoints/projects.py:30)
- Services: [list_user_projects_service()](backend/app/services/project_service.py:9), [delete_project_service()](backend/app/services/project_service.py:22)
- Mock repository: [MockProjectRepository](backend/app/db/mock_db.py)
- Models: [ProjectOut, ProjectInternal](backend/app/models/project.py), [UserContext](backend/app/models/user.py)

Dev Auth Placeholder
No Supabase is required in dev. The middleware accepts either:
- X-User-Id: <user_id> header (preferred in tests)
- Authorization: Bearer <user_id> as a fallback

See [get_current_user()](backend/app/core/security.py:7)

Run Locally
1) Create venv and install deps:
   - Windows (PowerShell/CMD)
     python -m venv backend\.venv
     backend\.venv\Scripts\python -m pip install -U pip
     backend\.venv\Scripts\pip install -r backend\requirements.txt
2) Start the server (default port 8000):
   - Windows
     set PYTHONPATH=%CD%\backend
     backend\.venv\Scripts\uvicorn app.main:app --reload --port 8000
3) Open API docs:
   - Swagger UI: http://localhost:8000/api/v1/docs
   - OpenAPI JSON: http://localhost:8000/api/v1/openapi.json

Seed Data (Mock)
On startup, the in-memory repo is seeded with three sample projects:
- proj_1 (owner: user_owner, members: [user_member])
- proj_2 (owner: user_other, members: [user_member])
- proj_3 (owner: user_owner) already soft-deleted (to test 409)

See seeding logic: [MockProjectRepository.seed()](backend/app/db/mock_db.py:18)

API Contract

1) GET /api/v1/projects
- Auth: required (use X-User-Id or Authorization Bearer)
- Query:
  - limit (default 20, max 100)
  - offset (default 0)
  - status (optional filter)
- Response 200:
  {
    "projects": [
      {
        "id": "proj_1",
        "name": "Owner Project",
        "description": "Project owned by user_owner",
        "owner_id": "user_owner",
        "created_at": "2024-01-15T10:00:00Z",
        "updated_at": "2024-01-15T10:00:00Z",
        "is_owner": true
      }
    ],
    "total": 1,
    "limit": 20,
    "offset": 0
  }

2) DELETE /api/v1/projects/{project_id}
- Auth: required
- Authorization policy:
  - HR/Admin: may delete ANY project (override)
  - Manager: may delete ONLY if they are the project owner
  - Member: cannot delete
- Behavior: Soft delete immediately, with 30-day retention configured by settings
- Response 200:
  {
    "message": "Project deleted successfully",
    "project_id": "proj_1",
    "deleted_at": "...",
    "permanent_deletion_date": "..."
  }
- Errors:
  - 401 Authorization required
  - 403 Only Manager or HR/Admin may delete (managers must be owner)
  - 404 Project not found
  - 409 Project already deleted

cURL Examples (Dev Auth)
- List projects as owner:
  curl -H "X-User-Id: user_owner" http://localhost:8000/api/v1/projects
- List projects as member:
  curl -H "X-User-Id: user_member" http://localhost:8000/api/v1/projects
- Delete as owner (Manager role required if not HR/Admin):
  curl -X DELETE -H "X-User-Id: user_owner" -H "X-User-Role: manager" http://localhost:8000/api/v1/projects/proj_1
- HR/Admin override (delete any project):
  curl -X DELETE -H "X-User-Id: hr_user" -H "X-User-Role: hr" http://localhost:8000/api/v1/projects/proj_2
- Delete as non-owner Manager (should 403):
  curl -X DELETE -H "X-User-Id: user_member" -H "X-User-Role: manager" http://localhost:8000/api/v1/projects/proj_1

Testing
Run tests:
- Windows
  set PYTHONPATH=%CD%\backend
  backend\.venv\Scripts\python -m pytest -q

Notable tests:
- View projects:
  - [test_list_projects_owner()](backend/tests/integration/test_projects_endpoints.py:6)
  - [test_list_projects_member()](backend/tests/integration/test_projects_endpoints.py:19)
  - [test_list_projects_stranger()](backend/tests/integration/test_projects_endpoints.py:33)
- Delete project (success and failures):
  - [test_delete_project_success_owner_then_list()](backend/tests/integration/test_delete_project_endpoints.py:6)
  - [test_delete_project_forbidden_not_owner()](backend/tests/integration/test_delete_project_endpoints.py:24)
  - [test_delete_project_not_found()](backend/tests/integration/test_delete_project_endpoints.py:33)
  - [test_delete_project_already_deleted_returns_conflict()](backend/tests/integration/test_delete_project_endpoints.py:42)

Configuration
Env settings: [settings](backend/app/config.py)
- api_v1_prefix=/api/v1
- project_name=FairPrice Project Management
- debug=True
- jwt_algorithm=HS256 (placeholder only)
- jwt_secret_key=dev-placeholder-secret (placeholder only)
- soft_delete_retention_days=30

Architecture Notes
- Endpoint layer is thin and stateless: [projects.py](backend/app/api/v1/endpoints/projects.py)
- Business logic isolated in services: [project_service.py](backend/app/services/project_service.py)
- Persistence abstracted via repository (mock now, MongoDB later): [mock_db.py](backend/app/db/mock_db.py)
- Dev auth is centralized: [security.py](backend/app/core/security.py)
- Role header for dev auth (optional): send X-User-Role with values member | manager | hr | admin

Swap-in Later (when DB and Supabase are ready)
- Replace mock repo with MongoDB repo implementation (keep the same method signatures used by services)
- Replace dev auth with Supabase JWT verification; populate [UserContext](backend/app/models/user.py) from claims
- Optionally add background job for permanent deletion sweeping (based on deleted_at + retention)

Acceptance Criteria Coverage
- Confirmation popup (frontend responsibility) — backend delete idempotency and errors support it
- Owner can delete; non-owner blocked — enforced in [delete_project_service()](backend/app/services/project_service.py:22)
- After deletion, project no longer listed — enforced via mock visibility rules
- View only applicable projects — handled by [list_user_projects_service()](backend/app/services/project_service.py:9)