# Timesheet Service (backend/timesheet/timesheet.py)

This document describes the HTTP routes provided by the Timesheet service. It allows authenticated users to log hours per project and provides HR/Managers with aggregated listings. Main module: [`timesheet.py`](backend/timesheet/timesheet.py)

Overview

- Purpose: Track and update hours by user and project; expose user and admin listings.
- Tech: Flask + Flask-CORS; MongoDB with indexes; inline JWT validation.
- Containerization: see [`Dockerfile`](backend/timesheet/Dockerfile)
- Dependencies: see [`requirements.txt`](backend/timesheet/requirements.txt)

Service Port and Run Modes

- Default port: 5705 (configurable via TIMESHEET_SERVICE_PORT).
- Development: python timesheet.py
- Production: via Docker Compose or container; debug toggled by FLASK_DEBUG.

Authentication and Roles

- Auth: Bearer JWT (HS256) decoded with SUPABASE_JWT_SECRET.
- Audience claim expected: "authenticated".
- Roles:
  - staff: can upsert and read own timesheets.
  - manager, hr: can list all timesheets via admin endpoint.
- Implementation: [`get_user_from_token()`](backend/timesheet/timesheet.py:68), [`require_auth`](backend/timesheet/timesheet.py:94).

Environment Variables

- SUPABASE_JWT_SECRET: HS256 secret used to validate JWTs (required).
- MONGODB_URI: Mongo connection string (default: mongodb://admin:admin123@mongodb:27017/fairprice_db?authSource=admin).
- MONGODB_DB: Database name (default: fairprice_db).
- MONGODB_CONNECT_TIMEOUT_MS: Mongo client timeout in ms (default: 5000).
- USERS_SERVICE_URL: Base URL to fetch user profile fallback (default: http://users-service:5710).
- TIMESHEET_SERVICE_PORT: HTTP port (default: 5705).
- FLASK_DEBUG: "True"/"False" for debug mode (default: True).

Collections and Indexes

- timesheets
  - Unique compound index on (user_id, project_id) named "user_project_unique".
  - Additional indexes: user_id, project_id, department, team.
- projects
- tasks
- Initialization: [`init_db()`](backend/timesheet/timesheet.py:38) ensures connectivity and indexes.

Access Control to Projects

A user can log time for a project if at least one is true:
1. They own the project.
2. They are listed as a project member (supports string or object forms).
3. They have tasks in the project as creator, owner, or assigned user.
Implementation: [`_has_project_access()`](backend/timesheet/timesheet.py:134)

Routes

- GET /health
  - Purpose: Service health with DB status.
  - Implementation: [`health()`](backend/timesheet/timesheet.py:206)
  - Response: 200 { "status": "ok", "service": "timesheet-api", "db": true|false }

- GET /api/timesheets
  - Auth: Bearer JWT (self user).
  - Purpose: List current user's timesheets; enriched with project_name (excludes personal projects).
  - Implementation: [`list_timesheets()`](backend/timesheet/timesheet.py:216)
  - Response: 200 { "success": true, "data": [ { user_id, project_id, hours, department, team, created_date, updated_date, project_name } ] }
  - Errors: 500 on DB errors or if DB not initialized.

- GET /api/timesheets/project/<project_id>
  - Auth: Bearer JWT (self user).
  - Purpose: Get current user's timesheet for one project; enriched with project_name.
  - Implementation: [`get_timesheet_for_project()`](backend/timesheet/timesheet.py:248)
  - Path params: project_id (string).
  - Responses:
    - 200 { "success": true, "data": { ...timesheet..., "project_name": "..." } }
    - 404 { "error": "Timesheet not found" }
    - 500 on DB errors or if DB not initialized.

- POST /api/timesheets
  - Auth: Bearer JWT (self user).
  - Purpose: Create/update (upsert) the timesheet entry for the current user+project.
  - Implementation: [`upsert_timesheet()`](backend/timesheet/timesheet.py:272)
  - Body JSON:
    - project_id: string (required)
    - hours: number >= 0 (required)
  - Behavior:
    - Validates hours >= 0 and numeric.
    - Verifies project access via [`_has_project_access()`](backend/timesheet/timesheet.py:134)
    - Fetches department/team from Users service at update time: [`_get_user_profile()`](backend/timesheet/timesheet.py:117)
    - Upserts document and sets created/updated metadata.
  - Responses:
    - 200 { "success": true, "message": "Timesheet updated", "data": { ... } }
    - 400 for validation errors (missing project_id, invalid hours).
    - 403 if user lacks access to the project.
    - 500 on DB errors or if DB not initialized.

- GET /api/timesheets/all
  - Auth: Bearer JWT (hr|manager only).
  - Purpose: List all timesheets with optional filters; enriched with project_name.
  - Implementation: [`list_all_timesheets()`](backend/timesheet/timesheet.py:337)
  - Query params (optional): project_id, department, team.
  - Responses:
    - 200 { "success": true, "data": [ ... ] }
    - 403 if role is not hr|manager.
    - 500 on DB errors or if DB not initialized.

Request/Response Examples

```bash
# Health
curl -s http://localhost:5705/health

# Upsert (self user)
curl -s -X POST http://localhost:5705/api/timesheets \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"project_id":"PRJ-XYZ","hours":12.5}'

# Get my timesheets
curl -s http://localhost:5705/api/timesheets \
  -H "Authorization: Bearer <JWT>"

# Get my timesheet for a project
curl -s http://localhost:5705/api/timesheets/project/PRJ-XYZ \
  -H "Authorization: Bearer <JWT>"

# Admin list (HR/Manager)
curl -s "http://localhost:5705/api/timesheets/all?project_id=PRJ-XYZ&department=Eng&team=Alpha" \
  -H "Authorization: Bearer <JWT>"
```

Schema

```javascript
{
  "user_id": "U123",
  "project_id": "PRJ-XYZ",
  "hours": 15.5,
  "department": "Engineering",
  "team": "Alpha",
  "created_date": "2025-01-01T00:00:00Z",
  "updated_date": "2025-01-07T12:00:00Z",
  "created_by": "U123",
  "updated_by": "U123"
}
```

Flow (Mermaid)

```mermaid
flowchart TD
  A[JWT Auth require_auth] -->|/api/timesheets (POST)| B[Validate hours & project access]
  B --> C[Fetch user profile (dept/team)]
  C --> D[Upsert timesheets (unique user_id+project_id)]
  D --> E[Return enriched doc (project_name)]
```

Notes and Edge Cases

- Project access supports legacy project membership schemas (string or object entries).
- Project name enrichment skips personal projects for self list by filtering type == "personal".
- DB not initialized returns 500; see `init_db()` and logs for diagnostics.
- Users service is queried via USERS_SERVICE_URL; if that base URL fails, a localhost fallback is attempted.

Internal Helpers (reference)

- [`get_user_from_token()`](backend/timesheet/timesheet.py:68): Decodes JWT into { id, email, role, username, team, department }.
- [`require_auth`](backend/timesheet/timesheet.py:94): Decorator extracting user_data and rejecting missing/invalid tokens.
- [`_get_user_profile()`](backend/timesheet/timesheet.py:117): Fetches department/team by user_id from Users service.
- [`_has_project_access()`](backend/timesheet/timesheet.py:134): Ownership, membership, or task participation enables logging hours.

Changelog and Plans

- Tight validation and access checks are covered by tests under [`backend/tests/test_timesheet_service.py`](backend/tests/test_timesheet_service.py)
- Consider rate-limiting or audit logging for production deployments.