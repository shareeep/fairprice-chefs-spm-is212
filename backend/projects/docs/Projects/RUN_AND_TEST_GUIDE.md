# Run and Test Guide

Step-by-step guide to:
- Start the backend with and without Docker
- Configure MongoDB connection (Atlas or local container)
- Run the automated tests (unit + integration)
- Verify DB connectivity and health

Related references:
- Implementation Plan: [backend/docs/PROJECTS_IMPLEMENTATION_PLAN.md](backend/docs/PROJECTS_IMPLEMENTATION_PLAN.md:1)
- Backend Overview: [backend/docs/BACKEND_OVERVIEW.md](backend/docs/BACKEND_OVERVIEW.md:1)
- Changelog: [backend/docs/BACKEND_CHANGELOG.md](backend/docs/BACKEND_CHANGELOG.md:1)
- API Docs: [backend/docs/API_DOCUMENTATION.md](backend/docs/API_DOCUMENTATION.md:1)

---

## 1) Prerequisites

- Windows 11 (PowerShell/CMD)
- Python 3.11+
- Docker Desktop (if running with containers)
- MongoDB Atlas project credentials OR use docker-compose Mongo container

---

## 2) Environment Variables

The backend uses:
- MONGODB_URI: Mongo connection string
- MONGODB_DB: Database name (default: fairprice_db)
- API_PORT: Flask port (default: 5000)
- FLASK_DEBUG: True/False (default: True for dev)
- SOFT_DELETE_RETENTION_DAYS: default 30

See [backend/config.py](backend/config.py:1) for defaults and [backend/.env.example](backend/.env.example:1) for a template.

---

## 3) Start Without Docker (Local Python)

Can also try set PYTHONPATH=%CD%\backend && set FLASK_TESTING=true && set USE_MOCK_DB=1 && backend\.venv\Scripts\python -m pytest -q

1. Create venv and install dependencies (CMD):
   ```
   python -m venv backend\.venv
   backend\.venv\Scripts\python -m pip install -U pip
   backend\.venv\Scripts\pip install -r backend\requirements.txt
   ```

2. Choose which Mongo to use:

   Option A: Atlas
   ```
   set "MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster-host>/?retryWrites=true&w=majority"
   set "MONGODB_DB=fairprice_db"
   ```

   Option B: Local Mongo (if you run docker-compose only for Mongo)
   ```
   set "MONGODB_URI=mongodb://admin:admin123@localhost:27017/fairprice_db?authSource=admin"
   set "MONGODB_DB=fairprice_db"
   ```

3. Start the app:
   ```
   set PYTHONPATH=%CD%\backend
   backend\.venv\Scripts\python backend\app.py
   ```
   - App entry: [backend/app.py](backend/app.py:1) with [python.create_app()](backend/app.py:1)
   - Server: http://localhost:5000

4. Quick health checks:
   - App health: http://localhost:5000/health
   - DB health: http://localhost:5000/health/db

5. Required headers for dev RBAC (in all API calls):
   ```
   X-User-Id: 20001
   X-User-Role: manager
   ```
   Implemented by [python.auth_middleware()](backend/middleware/auth.py:1).

---

## 4) Start With Docker (Full Stack)

1. Start both Flask API and Mongo:
   ```
   docker-compose up --build
   ```
   - Compose file: [docker-compose.yml](docker-compose.yml:1)
   - API: http://localhost:5000
   - Mongo: local container (mongodb)

2. Health checks:
   - App: http://localhost:5000/health
   - DB: http://localhost:5000/health/db (pings Mongo via [python.health_db()](backend/app.py:1))

3. Logs:
   ```
   docker-compose logs -f flask-app
   docker-compose logs -f mongodb
   ```

4. Stop:
   ```
   docker-compose down
   ```

Production-like compose:
```
docker-compose -f docker-compose.prod.yml up -d
```
- See [docker-compose.prod.yml](docker-compose.prod.yml:1)

---

## 5) Verify Database Connectivity (Atlas or Local)

Run the verification script:
```
set "MONGODB_URI=<your-uri>"
set "MONGODB_DB=fairprice_db"
backend\.venv\Scripts\python backend\scripts\verify_db.py
```

Expected output:
```
{'status': 'ok', 'db': 'fairprice_db', 'ping_ok': True, 'collections': ['tasks','projects'], 'time': '...Z'}
```

Script: [backend/scripts/verify_db.py](backend/scripts/verify_db.py:1)

---

## 6) Seed Sample Data (Optional)

With the app running or not (just needs Mongo reachable):
```
set "MONGODB_URI=<your-uri>"
set "MONGODB_DB=fairprice_db"
backend\.venv\Scripts\python backend\scripts\seed.py
```
Script: [backend/scripts/seed.py](backend/scripts/seed.py:1)

---

## 7) Run Automated Tests

Tests use mongomock (no external Mongo needed).

1. Install requirements (see step 3.1)

2. Run all tests:
   ```
   set PYTHONPATH=%CD%\backend
   set FLASK_TESTING=true
   set USE_MOCK_DB=1
   backend\.venv\Scripts\python -m pytest -q
   ```

- Pytest config: [backend/pytest.ini](backend/pytest.ini:1)
- Fixtures and test app: [backend/tests/conftest.py](backend/tests/conftest.py:1)
- Service tests: [backend/tests/test_project_service.py](backend/tests/test_project_service.py:1)
- Endpoint tests: [backend/tests/test_projects_endpoints.py](backend/tests/test_projects_endpoints.py:1)

---

## 8) Calling the API (Examples)

Headers (for dev):
```
X-User-Id: 20001
X-User-Role: manager
Content-Type: application/json
```

Create a project (Manager/HR):
```
curl -X POST http://localhost:5000/api/projects/ ^
  -H "X-User-Id: 20001" ^
  -H "X-User-Role: manager" ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"New Project\",\"description\":\"Test\"}"
```
Note: Only "name" is required; "description" is optional. Members are added automatically when tasks are assigned; there is no manual member management endpoint.

List projects (visible per role):
```
curl -X GET http://localhost:5000/api/projects ^
  -H "X-User-Id: 10001" ^
  -H "X-User-Role: staff"
```

See more examples in [backend/docs/API_DOCUMENTATION.md](backend/docs/API_DOCUMENTATION.md:1)

---

## 9) Troubleshooting

- Health OK, DB error on /health/db:
  - Ensure MONGODB_URI is correct and reachable
  - If using docker-compose dev, API expects mongodb hostname “mongodb” (inside Docker network). From host, use “localhost”.

- Atlas SRV URI issues:
  - Ensure dnspython is installed (included via pymongo)
  - Network rules allow your IP

- Port collision on 5000:
  - Stop other services or change port:
    ```
    set API_PORT=5001
    backend\.venv\Scripts\python backend\app.py
    ```

- RBAC denies operations:
  - Verify headers: X-User-Id must be numeric, X-User-Role one of staff|manager|hr
  - Manager can update/delete ONLY own projects; HR can operate on any

- Tests fail due to context:
  - Ensure FLASK_TESTING and USE_MOCK_DB are set (see step 7)
  - Ensure PYTHONPATH points to backend/

---

## 10) File Entry Points Cheat Sheet

- Start app (local Python): [backend/app.py](backend/app.py:1)
- Start stack (Docker): [docker-compose.yml](docker-compose.yml:1)
- Verify DB: [backend/scripts/verify_db.py](backend/scripts/verify_db.py:1)
- Seed data: [backend/scripts/seed.py](backend/scripts/seed.py:1)
- API routes: [backend/routes/projects.py](backend/routes/projects.py:1)
- Service layer: [backend/services/project_service.py](backend/services/project_service.py:1)
- RBAC middleware: [backend/middleware/auth.py](backend/middleware/auth.py:1)
- DB utils: [backend/utils/db.py](backend/utils/db.py:1)
- Tests: [backend/tests](backend/tests:1)

Done.