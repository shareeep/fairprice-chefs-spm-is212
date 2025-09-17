# Backend Setup and Testing Guide

This guide explains how to set up and run the FastAPI backend slice for:
- View Applicable Projects (SCRUM-23)
- Delete Projects (SCRUM-25)

The backend is database-agnostic and runs with an in-memory mock repository (no MongoDB/Supabase required).

Key files:
- App factory: [app.main](backend/app/main.py:6)
- Endpoints: [list_user_projects()](backend/app/api/v1/endpoints/projects.py:12), [delete_project()](backend/app/api/v1/endpoints/projects.py:30)
- Services: [list_user_projects_service()](backend/app/services/project_service.py:9), [delete_project_service()](backend/app/services/project_service.py:22)
- Mock repository: [MockProjectRepository](backend/app/db/mock_db.py)
- Models: [project.py](backend/app/models/project.py), [user.py](backend/app/models/user.py)
- Dev auth placeholder: [get_current_user()](backend/app/core/security.py:7)
- Requirements: [requirements.txt](backend/requirements.txt)

## Prerequisites

- Python 3.11 or 3.12 installed and available on PATH
- Git
- Windows (PowerShell/CMD) or macOS/Linux shell

Optional:
- cURL or a REST client (Insomnia/Postman)

## 1) Create Virtual Environment and Install Dependencies

Windows (PowerShell/CMD):
```
python -m venv backend\.venv
backend\.venv\Scripts\python -m pip install -U pip
backend\.venv\Scripts\pip install -r backend\requirements.txt
```

macOS/Linux:
```
python3 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install -U pip
pip install -r backend/requirements.txt
```

Dependencies are defined in [requirements.txt](backend/requirements.txt).

## 2) Run the Dev Server

Windows:
```
set PYTHONPATH=%CD%\backend
backend\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

macOS/Linux:
```
export PYTHONPATH="$(pwd)/backend"
uvicorn app.main:app --reload --port 8000
```

Open:
- Swagger UI: http://localhost:8000/api/v1/docs
- OpenAPI JSON: http://localhost:8000/api/v1/openapi.json

## 3) Dev Authentication (No Supabase Needed)

During development, you can authenticate by sending either:
- Header: `X-User-Id: <user_id>` (preferred in tests)
- OR Authorization header: `Authorization: Bearer <user_id>`

Auth logic is in [get_current_user()](backend/app/core/security.py:7).

## 4) Seed Data (Mock Repository)

On startup, the in-memory repository is seeded with:
- proj_1 (owner: `user_owner`, members: [`user_member`])
- proj_2 (owner: `user_other`, members: [`user_member`])
- proj_3 (owner: `user_owner`) – already soft-deleted

Seeder: [MockProjectRepository.seed()](backend/app/db/mock_db.py:18)

## 5) Try the Endpoints (cURL Examples)

Authorization policy for DELETE:
- HR/Admin: may delete ANY project (override)
- Manager: may delete ONLY if they are the project owner
- Member: cannot delete

List projects as owner:
```
curl -H "X-User-Id: user_owner" http://localhost:8000/api/v1/projects
```

List projects as member:
```
curl -H "X-User-Id: user_member" http://localhost:8000/api/v1/projects
```

Delete as owner (Manager role required if not HR/Admin):
```
curl -X DELETE -H "X-User-Id: user_owner" -H "X-User-Role: manager" http://localhost:8000/api/v1/projects/proj_1
```

HR/Admin override (delete any project, even if not owner):
```
curl -X DELETE -H "X-User-Id: hr_user" -H "X-User-Role: hr" http://localhost:8000/api/v1/projects/proj_2
```

Delete as non-owner Manager (403 expected):
```
curl -X DELETE -H "X-User-Id: user_member" -H "X-User-Role: manager" http://localhost:8000/api/v1/projects/proj_1
```

## 6) Run Tests

Windows:
```
RUN IN COMMAND PROMPT
set PYTHONPATH=%CD%\backend
backend\.venv\Scripts\python -m pytest -q
or try
set PYTHONPATH=%CD%\backend && backend\.venv\Scripts\python -m pytest -q
```

macOS/Linux:
```
export PYTHONPATH="$(pwd)/backend"
pytest -q
```

Tests are located under [backend/tests](backend/tests). Key test files:
- View Projects: [test_projects_endpoints.py](backend/tests/integration/test_projects_endpoints.py)
- Delete Project: [test_delete_project_endpoints.py](backend/tests/integration/test_delete_project_endpoints.py)

Pytest config: [pytest.ini](backend/pytest.ini)

Expected result:
```
.......                                                                  [100%]
7 passed, N warnings in X.XXs
```

## 7) Configuration

Settings file: [app.config](backend/app/config.py:1)

Defaults:
- `api_v1_prefix=/api/v1`
- `project_name="FairPrice Project Management"`
- `debug=True`
- `soft_delete_retention_days=30`

You can create a `backend/.env` to override, but none is required for this mock setup.

## 8) Troubleshooting

- If imports fail in tests, ensure `PYTHONPATH` is set as shown above.
- If port 8000 is busy, change `--port 8001` (and update the URL accordingly).
- If virtual environment gets corrupted:
  - Delete `backend/.venv/` and recreate it using step 1.

## 9) What to Swap Later (When DB/Auth Are Ready)

- Replace the mock repo with a MongoDB repository that implements the same capabilities:
  - `get_user_visible_projects`, `get_project_by_id`, `is_project_owner`, `soft_delete_project`
- Replace dev auth with real Supabase JWT verification.
- Optional: background job for permanent deletion after 30 days (policy already supported by models/services).

Reference plans:
- Implementation plan: [IMPLEMENTATION_PLAN.md](backend/IMPLEMENTATION_PLAN.md)
- Architecture diagrams: [ARCHITECTURE_DIAGRAM.md](backend/ARCHITECTURE_DIAGRAM.md)
- DB integration plan: [DATABASE_INTEGRATION_PLAN.md](backend/DATABASE_INTEGRATION_PLAN.md)