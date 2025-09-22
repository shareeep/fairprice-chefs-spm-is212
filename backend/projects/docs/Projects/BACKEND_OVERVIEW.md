# Backend Overview

Comprehensive overview of the Flask backend for Projects CRUD, including architecture, modules, responsibilities, and file-by-file descriptions with entry points.

## Architecture

- Framework: Flask
- Database: MongoDB (Atlas or containerized local Mongo)
- AuthN: Out of scope (handled by Supabase). This backend enforces AuthZ via roles passed in headers during development.
- RBAC: staff, manager, hr
- CRUD: Full Projects CRUD with soft delete + 30-day retention and cleanup
- Tests: Unit + Endpoint with mongomock

High-level request flow:
1) HTTP request enters Flask app factory [backend/app.py](backend/app.py:1) → CORS → Auth middleware [python.auth_middleware()](backend/middleware/auth.py:1)
2) Routed to blueprint [backend/routes/projects.py](backend/routes/projects.py:1)
3) Business logic executed via [python.ProjectService](backend/services/project_service.py:1)
4) DB accessed through [python.get_db()](backend/utils/db.py:1)

## Data model (Projects)

Stored in MongoDB collection projects, structure:
- project_id (string, PRJ-XXXXXX)
- name (string)
- description (string)
- status (active | completed | on_hold | cancelled)
- owner_id (int), owner_name (string)
- members: array of {user_id: int, user_name: string, role: staff|manager, added_date: ISO}
- created_date, updated_date (ISO)
- deleted (bool), deletion_date, permanent_deletion_date
- created_by, updated_by (int)

Pydantic models:
- [python.ProjectCreate](backend/models/project.py:1)
- [python.ProjectUpdate](backend/models/project.py:1)
- [python.ProjectMember](backend/models/project.py:1)
- [python.ProjectMemberUpdate](backend/models/project.py:1)
- [python.Project](backend/models/project.py:1)
- ID helper: [python.generate_project_id()](backend/models/project.py:1)

## Endpoints (Blueprint)

Implemented in [backend/routes/projects.py](backend/routes/projects.py:1):
- POST /api/projects/ — Create (manager/hr) → [python.create_project()](backend/routes/projects.py:12)
- GET /api/projects/ — List (by role visibility) → [python.list_projects()](backend/routes/projects.py:42)
- GET /api/projects/<project_id> — Get detail → [python.get_project()](backend/routes/projects.py:76)
- PUT /api/projects/<project_id> — Update (owner/hr) → [python.update_project()](backend/routes/projects.py:98)
- PATCH /api/projects/<project_id>/members — Manage members (owner/hr) → [python.update_project_members()](backend/routes/projects.py:133)
- DELETE /api/projects/<project_id> — Soft delete (owner/hr) → [python.delete_project()](backend/routes/projects.py:170)
- POST /api/projects/<project_id>/restore — Restore (hr) → [python.restore_project()](backend/routes/projects.py:197)

Health:
- GET /health — App health → [python.health()](backend/app.py:1)
- GET /health/db — DB connectivity ping → [python.health_db()](backend/app.py:1)

## RBAC rules

- staff
  - View only projects where user_id is in members
- manager
  - Create projects
  - View projects they own
  - Update/Delete/Manage members for their own projects
- hr
  - Full override (view/update/delete/restore any project)

Checked in code via:
- Decorator [python.require_roles()](backend/middleware/auth.py:1)
- Access checks inside [python.Project.can_access()](backend/models/project.py:1) and [python.Project.can_modify()](backend/models/project.py:1)
- Service layer cross-checks [backend/services/project_service.py](backend/services/project_service.py:1)

## Soft delete and cleanup

Delete endpoint marks project:
- deleted=true, deletion_date=now, permanent_deletion_date=now+30d
- associated tasks removed immediately

Retention cleanup:
- [python.CleanupService.cleanup_expired_projects()](backend/services/cleanup_service.py:1) purges expired projects and their tasks
- Can be scheduled externally; provided helper [python.scheduled_cleanup()](backend/services/cleanup_service.py:1)

## File-by-file summary

- App and Blueprints
  - [backend/app.py](backend/app.py:1): App factory, CORS, middleware wiring, blueprint registration, health endpoints
  - [backend/routes/projects.py](backend/routes/projects.py:1): REST endpoints

- Business Logic and Models
  - [backend/services/project_service.py](backend/services/project_service.py:1): CRUD, member management, retention logic
  - [backend/services/cleanup_service.py](backend/services/cleanup_service.py:1): permanent delete cleanup
  - [backend/models/project.py](backend/models/project.py:1): Pydantic models and validators

- Middleware and Config
  - [backend/middleware/auth.py](backend/middleware/auth.py:1): dev auth middleware, role decorators
  - [backend/config.py](backend/config.py:1): app settings (port, roles, retention days)
  - [backend/utils/db.py](backend/utils/db.py:1): Mongo connection, index creation, and accessor

- Scripts (Ops/Dev)
  - [backend/scripts/seed.py](backend/scripts/seed.py:1): seed sample projects
  - [backend/scripts/verify_db.py](backend/scripts/verify_db.py:1): direct Mongo ping and collection list

- Tests
  - [backend/tests/conftest.py](backend/tests/conftest.py:1): Flask test app with mongomock and fixtures
  - [backend/tests/test_project_service.py](backend/tests/test_project_service.py:1): service unit tests
  - [backend/tests/test_projects_endpoints.py](backend/tests/test_projects_endpoints.py:1): REST endpoints tests
  - [backend/pytest.ini](backend/pytest.ini:1): pytest config

- Docker and Docs
  - [backend/Dockerfile](backend/Dockerfile:1): production image with gunicorn
  - [docker-compose.yml](docker-compose.yml:1): dev stack (Flask + Mongo)
  - [docker-compose.prod.yml](docker-compose.prod.yml:1): prod stack
  - Guides:
    - [backend/docs/API_DOCUMENTATION.md](backend/docs/API_DOCUMENTATION.md:1)
    - [backend/docs/DOCKER_SETUP_GUIDE.md](backend/docs/DOCKER_SETUP_GUIDE.md:1)
    - [backend/docs/PROJECTS_IMPLEMENTATION_PLAN.md](backend/docs/PROJECTS_IMPLEMENTATION_PLAN.md:1)
    - [backend/docs/BACKEND_CHANGELOG.md](backend/docs/BACKEND_CHANGELOG.md:1)

## Indexes

Created in [python.init_db()](backend/utils/db.py:1):
- projects: project_id (unique), owner_id, members.user_id, deleted, permanent_deletion_date, status
- tasks: task_id (unique), project_id

## Environment variables (common)

- MONGODB_URI: connection string (Atlas or docker-compose mongodb)
- MONGODB_DB: default fairprice_db
- API_PORT: default 5000
- FLASK_DEBUG: True/False
- SOFT_DELETE_RETENTION_DAYS: default 30

## Notes

- All user IDs are numeric (int).
- Dev-only header-based auth requires X-User-Id and X-User-Role.
- Supabase JWT verification can later populate g.current_user; the route/service RBAC already exists.
