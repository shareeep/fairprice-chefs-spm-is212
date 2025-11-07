# FairPrice SPM - Project Management System

A full-stack microservices-based project management system with role-based access control, real-time collaboration, time tracking, and comprehensive CI/CD automation. 

### Team Members

Scrum Master + Developer:
Fayaz (@fayazlol)

Product Owner + Developer:
Shariff (@shareeep)

Developer:
Anya (@anyahaseyo)

Developer:
Bjorn (@bjorntin)

Developer:
Dayner (@pekcheronn)

---

## 🚀 Quick Start

### 0. Download and Install Bun, Docker Desktop

- **Bun:** [https://bun.com/docs/installation](https://bun.com/docs/installation)
- **Docker** [https://docs.docker.com/get-started/get-docker/](https://docs.docker.com/get-started/get-docker/)

### 1. Clone Repository

```bash
git clone https://github.com/shareeep/fairprice-chefs-spm-is212.git
cd fairprice-chefs-spm-is212
```

### 2. Setup Environment Variables

#### Backend (`.env`)

```bash
cd backend
cp .env.example .env
# Edit .env with your credentials:
# - MongoDB Atlas URI
# - Supabase URL, keys, JWT secret
```

See `backend/.env.example` for all required variables and instructions.

#### Frontend (`.env.local`)

```bash
cd frontend
cp .env.local.example .env.local
# Edit .env.local with your Supabase credentials
```

See `frontend/.env.local.example` for required variables.

> 📖 **Detailed setup guides:** See `backend/README.md` and `frontend/README.md`

### 3. Start Backend Services

```bash
cd backend
docker-compose up -d --build
```

This starts all 17 microservices (auth, projects, tasks, notifications, etc.)

### 4. Start Frontend

```bash
cd frontend
bun install
bun run dev
```

**Access:** [http://localhost:5173](http://localhost:5173)

---

## 🔐 Test Accounts

Use these accounts to explore different roles:

| Role | Email | Password | Access Level |
|------|-------|----------|--------------|
| HR/Admin | <harper@fairprice.com> | spm123 | Full Access |
| HR/Admin | <cposkitt@smu.edu.sg> | spm123 | Full Access |
| HR/Admin | <kklee@smu.edu.sg> | spm123 | Full Access |
| Manager | <max@fairprice.com> | spm123 | Project Management |
| Staff | <sophie@fairprice.com> | spm123 | Basic Tasks |
| Staff | <stella@fairprice.com> | spm123 | Basic Tasks |

### 📧 Email Notifications Demo

Note: As the email notification features require accounts with real emails, do kindly use the respective email for whoever is testing out the code to view how the email notifications work, as the emails should be sent to your respective emails.

Note: To test the daily digest email, you would have to edit the following code and change the daily digest email schedule timing, before rebuilding the docker container to view a sample of how it would work in real time

Edit `daily_digest_service.py`, under `backend/notification/daily_digest`
Line 121:

```python
trigger=CronTrigger(hour=8, minute=0, timezone=TIMEZONE),
```

Do edit the hour and minute to be indicative of a timing closer to the time tested, where hour represents hour in 24h notation (0-23) and minute represents minutes (0-60)

---

## ✨ Key Features

### Project Management

- 📋 **Project Creation & Management** - Create projects, assign teams, track progress
- ✅ **Task Management** - Create, assign, track tasks with subtasks
- 🔄 **Recurring Tasks** - Automated task creation on schedules
- 💬 **Comments & Collaboration** - Real-time comments on tasks
- 📊 **Board Filters** - Advanced filtering by status, priority, assignee

### Time Tracking & Reports

- ⏱️ **Timesheet Management** - Track time spent on tasks
- 📈 **Project Reports** - Generate PDF reports with analytics
- 👥 **Team Summaries** - Workload distribution and capacity planning
- 📧 **Daily Digest Emails** - Automated summary emails

### Notifications

- 🔔 **In-App Notifications** - Real-time alerts for tasks and comments
- 📧 **Email Notifications** - Task assignments, comments, updates
- ⚙️ **Notification Settings** - Customizable notification preferences (found by clicking profile, and clicking on Notification Settings - available to Managers and above)
- 📥 **Notification Center** - Centralized notification management (found by clicking the bell icon in the header)

### Role-Based Access

- 👔 **Manager Role** - Project creation and management
- 🏢 **HR Role** - User management and full projects access
- 👤 **Member Role** - Task execution

---

## 🏗️ Tech Stack

### Frontend

- **Framework:** React 18 with TypeScript
- **Build Tool:** Vite (lightning-fast HMR)
- **Styling:** Tailwind CSS + shadcn/ui components
- **Package Manager:** Bun
- **E2E Testing:** Playwright
- **State Management:** React Context API
- **Real-time:** WebSocket connections on Task Board, SSE for Notifications/Toasts

### Backend

- **Framework:** Flask (Python 3.11+)
- **Architecture:** 17 Microservices
- **Database:** MongoDB Atlas (cloud-hosted)
- **Authentication:** Supabase Auth + JWT validation
- **File Storage:** Supabase
- **Containerization:** Docker + Docker Compose
- **Unit Testing:** unittest, Pytest with 70% coverage requirement

### Infrastructure & DevOps

- **CI/CD:** GitHub Actions + Pre-push hooks
- **Scripts:** Cross-platform (PowerShell + Bash)
- **Database Backup:** Automated backup/restore scripts
- **Secret Scanning:** Gitleaks
- **Linting:** Ruff (Python), ESLint (TypeScript)

## 🔧 CI/CD Pipeline

### Local Pre-Push Automation (~3-4 min)

**Setup** (one-time):

```bash
cd ci
.\install-hooks.ps1      # Windows
./install-hooks.sh       # Mac/Linux
```

**What runs before every push (6 steps):**

1. Frontend build (TypeScript + Vite)
2. Backend unit tests (only changed services, 70% coverage min)
3. MongoDB backup
4. E2E tests (Playwright, full suite)
5. MongoDB restore (always runs)
6. Secret scanning (Gitleaks, optional)

**Skip if needed:**

```bash
git push --no-verify
```

### GitHub Actions

- **Backend Tests**: 11 services tested in parallel, 70% coverage required
- **Lint & Security**: Frontend (ESLint) + Backend (Ruff/Black) + Gitleaks secret scanning
- **E2E Tests**: Disabled (manual trigger only, run locally via pre-push hooks instead)

## 🧪 Testing

### Backend Unit Tests

```bash
# Run ALL unit tests with coverage (~2.5 min)
cd ci
.\run-all-unittests.ps1      # Windows
./run-all-unittests.sh       # Mac/Linux

# Test specific service
cd backend/comments
pytest --cov=. --cov-report=html
```

**Coverage:** 11/17 services tested (comments, subtasks, recurring_tasks, users, 7 notification services)

### Frontend E2E Tests

```bash
# To initialise Playwright in the repo, must first run:
bunx playwright install

# Recommended: with database backup/restore
cd ci
.\e2e-with-backup.ps1      # Windows
./e2e-with-backup.sh       # Mac/Linux

# Manual (without backup, not recommended)
cd frontend
bunx playwright test
```

### Linting

```bash
# Backend
cd backend/tasks
ruff check --fix .

# Frontend
cd frontend
bun run lint --fix
```

## 📁 Project Structure

```
fairprice-chefs-spm-is212/
├── frontend/                    # React + Vite + TypeScript
│   ├── src/
│   │   ├── components/         # shadcn/ui + custom components
│   │   ├── pages/              # Route components
│   │   ├── contexts/           # React Context providers
│   │   ├── services/           # API clients
│   │   └── types/              # TypeScript definitions
│   ├── playwright/             # E2E test suites
│   └── package.json            # Bun dependencies
│
├── backend/                     # Python Flask microservices
│   ├── auth/                   # Supabase authentication
│   ├── projects/               # Project management service
│   ├── tasks/                  # Task CRUD service
│   ├── subtasks/               # Subtask management
│   ├── comments/               # Comment system
│   ├── users/                  # User profiles
│   ├── timesheet/              # Time tracking
│   ├── recurring_tasks/        # Task automation
│   ├── reports-service/        # PDF generation
│   ├── notification/           # Alerts & emails
│   ├── team-summary-service/   # Workload analytics
│   ├── project_utils_service/  # Shared utilities
│   └── mongo-backup/           # DB backup scripts
│
├── ci/                          # CI/CD automation scripts (4 scripts)
│   ├── install-hooks.ps1       # Windows: install git hooks (one-time)
│   ├── install-hooks.sh        # Mac/Linux: install git hooks (one-time)
│   ├── run-all-unittests.ps1   # Windows: run all backend unit tests
│   ├── run-all-unittests.sh    # Mac/Linux: run all backend unit tests
│   ├── e2e-with-backup.ps1     # Windows: E2E tests with DB backup/restore
│   ├── e2e-with-backup.sh      # Mac/Linux: E2E tests with DB backup/restore
│   ├── pre-push-hook.ps1       # Windows: pre-push automation (auto-runs)
│   ├── pre-push-hook.sh        # Mac/Linux: pre-push automation (auto-runs)
│   ├── CI_IMPLEMENTATION.md    # Technical implementation details
│   ├── SUMMARY.md              # CI/CD strategy overview
│   └── README.md               # CI scripts documentation
│
├── .github/
│   └── workflows/              # GitHub Actions CI
│       ├── backend-tests.yml   # Unit test automation
│       ├── lint-security.yml   # Code quality checks
│       └── e2e-tests.yml       # E2E tests (disabled)
│
├── docker-compose.yml           # Development services
└── README.md                    # This file
```

## 🚀 Development Workflow

```bash
# 1. Start backend services
cd backend && docker-compose up -d --build

# 2. Start frontend dev server
cd frontend && bun run dev

# 3. Make changes (hot reload automatic)

# 4. Test locally
cd ci && .\run-all-unittests.ps1  # Unit tests
cd ci && .\e2e-with-backup.ps1     # E2E tests

# 5. Push (pre-push hooks run automatically)
git push
```

## 📖 Additional Documentation

- **[Backend README](backend/README.md)** - Backend setup, service ports, testing guide
- **[Frontend README](frontend/README.md)** - Frontend setup, E2E testing, troubleshooting
- **[CI/CD README](ci/README.md)** - Complete CI/CD scripts documentation
- **[CI Implementation](ci/CI_IMPLEMENTATION.md)** - Technical implementation details
- **[CI Summary](ci/SUMMARY.md)** - CI/CD strategy overview

## 🔍 Troubleshooting

```bash
# Port conflicts
netstat -ano | findstr :5000  # Windows
lsof -ti:5000 | xargs kill -9 # Mac/Linux

# MongoDB not connecting
docker-compose restart mongodb

# Pre-push hooks not working
cd ci && .\install-hooks.ps1

# E2E tests failing
cd frontend && bunx playwright install
```

## 📄 License

This project is part of the IS212 Software Project Management course at Singapore Management University.
