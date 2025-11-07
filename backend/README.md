# Backend

FairPrice Chefs SPM Backend - Microservices architecture with Flask, MongoDB, and Supabase Auth.

## 🚀 Quick Start

### 1. Start All Services

Run all backend services in detached mode:

```bash
cd backend
docker-compose up -d --build
```

This will start all microservices including:

- Auth Service (Port 5001)
- Projects Service (Port 5000)
- Tasks Service (Port 5702)
- Comments Service (Port 5703)
- Reports Service (Port 5704)
- Timesheet Service (Port 5705)
- Users Service (Port 5710)
- Team Summary Service (Port 5712)
- Project Utils Service (Port 5769)
- Subtasks Service (Port 5799)
- Tasks Email Notification (Port 5952)
- Tasks In-App Notification (Port 5953)
- Comments In-App Notification (Port 5954)
- Notification Settings (Port 5956)
- Daily Digest (Port 5957)
- Notification Center (Port 5958)
- Comments Email Notification (Port 5969)

> **Note**: The `--build` flag ensures Docker rebuilds images if there are code changes.

### 2. Stop All Services

To stop and remove all containers (including volumes):

```bash
docker-compose down -v
```

> **Warning**: The `-v` flag removes volumes, which will delete any data stored in Docker volumes.

---

## 🧪 Testing

### Automated Testing (Recommended)

Run all unit tests across all services with coverage reporting:

**Mac/Linux:**

```bash
cd ../ci
chmod +x run-all-unittests.sh
./run-all-unittests.sh
```

**Windows (PowerShell):**

```powershell
cd ../ci
.\run-all-unittests.ps1
```

This script will:

- 📦 Create isolated virtual environments for each service
- 🧪 Run all unit tests with coverage reporting
- 📊 Display a summary table with results and coverage percentages
- ⚡ Cache dependencies for faster subsequent runs

---

### Manual Testing (Individual Services)

If you need to test a specific service manually, navigate to the service directory and run:

#### Services with Unit Tests

**Comments Service:**

```bash
cd backend/comments
python -m venv .venv_test
source .venv_test/bin/activate  # On Windows: .venv_test\Scripts\activate
pip install -r requirements.txt
pip install pytest pytest-cov
pytest -v --cov=. --cov-report=term-missing --cov-report=html
deactivate
```

**Subtasks Service:**

```bash
cd backend/subtasks
python -m venv .venv_test
source .venv_test/bin/activate  # On Windows: .venv_test\Scripts\activate
pip install -r requirements.txt
pip install pytest pytest-cov
pytest -v --cov=. --cov-report=term-missing --cov-report=html
deactivate
```

**Users Service:**

```bash
cd backend/users
python -m venv .venv_test
source .venv_test/bin/activate  # On Windows: .venv_test\Scripts\activate
pip install -r requirements.txt
pip install pytest pytest-cov
pytest -v --cov=. --cov-report=term-missing --cov-report=html
deactivate
```

**Recurring Tasks Service (Unit Tests Only):**

```bash
cd backend/recurring_tasks
python -m venv .venv_test
source .venv_test/bin/activate  # On Windows: .venv_test\Scripts\activate
pip install -r requirements.txt
pip install pytest pytest-cov
# Run only unit tests (exclude integration tests)
pytest -v --cov=. --cov-report=term-missing --cov-report=html --ignore=test_recurring_tasks.py test_recurring_service_unit.py
deactivate
```

**Notification Services:**

Each notification service has its own tests. Example for `comments_email`:

```bash
cd backend/notification/comments_email
python -m venv .venv_test
source .venv_test/bin/activate  # On Windows: .venv_test\Scripts\activate
pip install -r requirements.txt
pip install pytest pytest-cov
pytest -v --cov=. --cov-report=term-missing --cov-report=html
deactivate
```

> Replace `comments_email` with any of: `comments_inapp`, `daily_digest`, `notification_center`, `notification_settings`, `tasks_email`, `tasks_inapp`

#### Services with Tests in `backend/tests/`

**Reports Service:**

```bash
cd backend/tests
python -m venv .venv_test
source .venv_test/bin/activate  # On Windows: .venv_test\Scripts\activate
pip install -r ../reports-service/requirements.txt
pip install pytest pytest-cov
pytest -v --cov=. --cov-report=term-missing --cov-report=html test_reports_service.py
deactivate
```

**Timesheet Service:**

```bash
cd backend/tests
python -m venv .venv_test
source .venv_test/bin/activate  # On Windows: .venv_test\Scripts\activate
pip install -r ../timesheet/requirements.txt
pip install pytest pytest-cov
pytest -v --cov=. --cov-report=term-missing --cov-report=html test_timesheet_service.py
deactivate
```

**Team Summary Service:**

```bash
cd backend/tests
python -m venv .venv_test
source .venv_test/bin/activate  # On Windows: .venv_test\Scripts\activate
pip install -r ../team-summary-service/requirements.txt
pip install pytest pytest-cov
pytest -v --cov=. --cov-report=term-missing --cov-report=html test_team_summary_service.py
deactivate
```

#### Services Without Unit Tests

The following services don't have unit tests yet:

- Auth Service
- Projects Service
- Tasks Service
- Project Utils Service

---

## 📁 Project Structure

```text
backend/
├── auth/                       # Authentication service
├── projects/                   # Project management service
├── tasks/                      # Task management service
├── comments/                   # Comments service (has tests)
├── subtasks/                   # Subtasks service (has tests)
├── users/                      # Users service (has tests)
├── recurring_tasks/            # Recurring tasks service (has tests)
├── reports-service/            # Reports generation (tests in backend/tests/)
├── timesheet/                  # Timesheet tracking (tests in backend/tests/)
├── team-summary-service/       # Team summaries (tests in backend/tests/)
├── project_utils_service/      # Shared utilities
├── mongo-backup/               # Database backup/restore utilities
├── notification/               # Notification services
│   ├── comments_email/         # (has tests)
│   ├── comments_inapp/         # (has tests)
│   ├── daily_digest/           # (has tests)
│   ├── notification_center/    # (has tests)
│   ├── notification_settings/  # (has tests)
│   ├── tasks_email/            # (has tests)
│   └── tasks_inapp/            # (has tests)
├── tests/                      # reports-service, timesheet, team-summary-service
├── docker-compose.yml          # Docker services configuration
└── .env                        # Environment variables (not in git)
```

---

## 🔧 Service Details

### Core Services

| Service | Port | Description | Has Tests |
|---------|------|-------------|-----------|
| Auth | 5001 | Authentication & user management | ❌ |
| Projects | 5000 | Project management & data operations | ❌ |
| Tasks | 5702 | Task management with real-time features | ❌ |
| Comments | 5703 | Comment management | ✅ |
| Reports | 5704 | Report generation | ✅ |
| Timesheet | 5705 | Time tracking | ✅ |
| Users | 5710 | User profile management | ✅ |
| Team Summary | 5712 | Team analytics | ✅ |
| Project Utils | 5769 | Shared utility operations | ❌ |
| Subtasks | 5799 | Subtask management | ✅ |

### Notification Services

| Service | Port | Description | Has Tests |
|---------|------|-------------|-----------|
| Tasks Email | 5952 | Email notifications for tasks | ✅ |
| Tasks In-App | 5953 | In-app notifications for tasks | ✅ |
| Comments In-App | 5954 | In-app notifications for comments | ✅ |
| Notification Settings | 5956 | User notification preferences | ✅ |
| Daily Digest | 5957 | Daily summary emails | ✅ |
| Notification Center | 5958 | Centralized notification management | ✅ |
| Comments Email | 5969 | Email notifications for comments | ✅ |

---

## 🛠️ Useful Docker Commands

```bash
# View logs for all services
docker-compose logs -f

# View logs for specific service
docker-compose logs -f auth-api

# Restart a specific service
docker-compose restart auth-api

# Rebuild a specific service
docker-compose up -d --build auth-api

# Check running containers
docker-compose ps

# Stop services without removing volumes
docker-compose down

# Remove all containers, networks, and volumes
docker-compose down -v
```

---

## 🔍 Health Checks

Each service has a health endpoint at `/health`:

```bash
curl http://localhost:5001/health  # Auth
curl http://localhost:5000/health  # Projects
curl http://localhost:5702/health  # Tasks
# ... and so on for other services
```

---

## 🐛 Troubleshooting

**Services won't start?**

```bash
# Check logs
docker-compose logs [service-name]

# Verify ports are not in use
netstat -ano | findstr :5000  # Windows
lsof -i :5000                 # Mac/Linux

# Rebuild from scratch
docker-compose down -v
docker-compose up -d --build
```

**Tests failing?**

- Ensure virtual environment is activated
- Check that all dependencies are installed
- Verify MongoDB connection in `.env`
- See individual service READMEs for service-specific troubleshooting

**MongoDB backup/restore issues?**

See `backend/mongo-backup/README.md` for detailed instructions.

---

## 📚 Additional Documentation

For more detailed information about specific services:

- **Docker Setup**: See `docker-compose.yml` for service configurations
- **MongoDB Backup**: `backend/mongo-backup/README.md`
- **Individual Services**: Each service directory has its own README with specific details
- **CI/CD**: See `ci/README.md` for continuous integration setup

---

## 🔐 Environment Variables

The `.env` file should contain:

- **Supabase Configuration**
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`
  - `SUPABASE_JWT_SECRET`
  - `SUPABASE_SERVICE_KEY`

- **MongoDB Configuration**
  - `MONGO_URI`
  - Database connection strings

- **Service Ports** (optional overrides)
  - `AUTH_PORT`, `API_PORT`, `TASKS_API_PORT`, etc.

- **CORS Configuration**
  - `CORS_ORIGINS` (default: `http://localhost:5173`)

> ⚠️ **Never commit `.env` to version control**. It's already in `.gitignore`.

---

## 📖 Documentation References

- [Flask Documentation](https://flask.palletsprojects.com/)
- [MongoDB Documentation](https://www.mongodb.com/docs/)
- [Docker Documentation](https://docs.docker.com/)
- [Supabase Documentation](https://supabase.com/docs)
- [pytest Documentation](https://docs.pytest.org/)
