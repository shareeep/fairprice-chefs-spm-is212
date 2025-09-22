# Backend Changelog

This document captures the key changes implemented for the Flask backend to deliver fully functional Projects CRUD with MongoDB, RBAC, Docker support, tests, and operational tooling.

Date: 2025-09-21

## Major Changes

- Switched backend implementation to Flask with structured modules and blueprints
  - App factory and wiring: [backend/app.py](backend/app.py:1) with [python.create_app()](backend/app.py:1)
  - Project routes blueprint: [backend/routes/projects.py](backend/routes/projects.py:1)
  - Service layer: [backend/services/project_service.py](backend/services/project_service.py:1) with [python.ProjectService](backend/services/project_service.py:1)

- RBAC middleware (header-based dev shim)
  - [backend/middleware/auth.py](backend/middleware/auth.py:1) with [python.auth_middleware()](backend/middleware/auth.py:1), [python.require_roles()](backend/middleware/auth.py:1), [python.current_user()](backend/middleware/auth.py:1)

- MongoDB integration and indexes
  - [backend/utils/db.py](backend/utils/db.py:1) with [python.init_db()](backend/utils/db.py:1), [python.get_db()](backend/utils/db.py:1)
  - Auto-indexing for projects and tasks collections upon init_db()

- Data models and validation (Pydantic v2)
  - [backend/models/project.py](backend/models/project.py:1) with:
    - [python.ProjectCreate](backend/models/project.py:1)
    - [python.ProjectUpdate](backend/models/project.py:1)
    - [python.ProjectMember](backend/models/project.py:1)
    - [python.ProjectMemberUpdate](backend/models/project.py:1)
    - [python.Project](backend/models/project.py:1)
    - [python.generate_project_id()](backend/models/project.py:1)

- Projects CRUD endpoints with role enforcement
  - [backend/routes/projects.py](backend/routes/projects.py:1)
  - Endpoints: POST /, GET /, GET /<id>, PUT /<id>, PATCH /<id>/members, DELETE /<id>, POST /<id>/restore

- Soft delete policy (30-day retention) and cleanup service
  - [backend/services/project_service.py](backend/services/project_service.py:1) – delete marks project deleted and removes tasks
  - [backend/services/cleanup_service.py](backend/services/cleanup_service.py:1) with [python.CleanupService](backend/services/cleanup_service.py:1), [python.scheduled_cleanup()](backend/services/cleanup_service.py:1)

- Health endpoints
  - Health: GET /health
  - DB ping: GET /health/db (new)
    - Implemented in [backend/app.py](backend/app.py:1) via [python.health_db()](backend/app.py:1)

- Test suite (unit + endpoint integration) with mongomock
  - [backend/tests/conftest.py](backend/tests/conftest.py:1) – Flask app with in-memory DB, fixtures
  - [backend/tests/test_project_service.py](backend/tests/test_project_service.py:1) – service unit tests
  - [backend/tests/test_projects_endpoints.py](backend/tests/test_projects_endpoints.py:1) – endpoint tests via Flask test client
  - [backend/pytest.ini](backend/pytest.ini:1)

- Development scripts and docs
  - Seed data: [backend/scripts/seed.py](backend/scripts/seed.py:1)
  - DB connectivity verifier: [backend/scripts/verify_db.py](backend/scripts/verify_db.py:1)
  - Docker setup guide: [backend/docs/DOCKER_SETUP_GUIDE.md](backend/docs/DOCKER_SETUP_GUIDE.md:1)
  - API reference: [backend/docs/API_DOCUMENTATION.md](backend/docs/API_DOCUMENTATION.md:1)
  - Implementation plan: [backend/docs/PROJECTS_IMPLEMENTATION_PLAN.md](backend/docs/PROJECTS_IMPLEMENTATION_PLAN.md:1)

## Behavioral Notes

- Numeric User IDs: enforced across all routes and models.
- RBAC:
  - Staff: view only projects they are members of.
  - Manager: create projects; update/delete/manage members for own projects.
  - HR/Admin: full override (view, update, delete, restore any project).
- Soft Delete visibility:
  - Soft-deleted projects hidden from non-HR users.
  - HR can restore via POST /api/projects/<id>/restore.
- Task cleanup:
  - On project delete request, associated tasks are deleted immediately.
  - Cleanup service permanently deletes projects past retention window.

## Internal Architecture Improvements

- Removed global service singletons; services are instantiated per-request to avoid app context issues.
- Pydantic v2 compliant validators (pattern instead of regex, model_validator/field_validator).
- Added /health/db and verify_db.py to operationalize DB availability checks.
- Dockerized dev and prod with health checks and persistent volumes.
