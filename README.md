# FairPrice Chefs - Project Management System

A microservices-based project management system with role-based access control, real-time collaboration, and comprehensive CI automation.

## 🚀 Quick Start

### Prerequisites

- Docker & Docker Compose
- Git

### Setup & Run

```bash
# Clone repository
git clone https://github.com/shareeep/fairprice-chefs-spm-is212/
cd fairprice-chefs-spm-is212

# Start all services
cd backend
docker-compose up --build -d

cd frontend
bun i
bun run dev

Access application
Frontend: http://localhost:5173
```

## 🏗️ Architecture

### Tech Stack

**Frontend**
- **Framework:** React 18 with TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS + shadcn/ui components
- **Package Manager:** Bun (fast alternative to npm)
- **E2E Testing:** Playwright
- **State Management:** React Context API
- **Real-time:** WebSocket connections

**Backend**
- **Framework:** Flask (Python 3.11+)
- **Architecture:** Microservices (17 services)
- **Database:** MongoDB Atlas
- **Authentication:** Supabase Auth + JWT
- **Containerization:** Docker + Docker Compose

**CI/CD**
- **Scripts:** PowerShell (.ps1) + Bash (.sh) for cross-platform support
- **Git Hooks:** Pre-push automation
- **GitHub Actions:** Automated testing, linting, security scanning
- **Testing:** Pytest (backend), Playwright (E2E)


## 🔧 CI/CD Pipeline

### Local Pre-Push Automation (~3-4 min)

**Setup** (one-time):
```bash
cd ci
.\install-hooks.ps1      # Windows
./install-hooks.sh       # Mac/Linux
```

**What runs before every push:**
1. Frontend build (TypeScript + Vite)
2. Backend unit tests (11 services, 70% coverage min)
3. MongoDB backup
4. E2E tests (Playwright)
5. Database restore
6. Secret scanning (Gitleaks)

**Skip if needed:**
```bash
git push --no-verify
```

### GitHub Actions

- **Backend Tests**: 11 services tested in parallel, 70% coverage required
- **Lint & Security**: ESLint, Ruff, Gitleaks (non-blocking except secrets)
- **E2E Tests**: Disabled (run locally instead)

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

**Coverage:** 14/17 services tested

### Frontend E2E Tests

```bash
cd frontend
bun run test:e2e              # All tests
bun run test:e2e:ui           # With UI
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
├── ci/                          # CI/CD automation scripts
│   ├── install-hooks.ps1       # Windows git hook installer
│   ├── install-hooks.sh        # Mac/Linux git hook installer
│   ├── pre-push-hook.ps1       # Windows pre-push automation
│   ├── pre-push-hook.sh        # Mac/Linux pre-push automation
│   ├── e2e-with-backup.ps1     # Windows E2E with DB backup
│   ├── e2e-with-backup.sh      # Mac/Linux E2E with DB backup
│   └── .ruff.toml              # Python linting config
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
# 1. Start services
cd backend && docker-compose up --build

# 2. Start frontend
cd frontend && bun run dev

# 3. Make changes (hot reload automatic)

# 4. Test locally
cd ci && .\run-all-unittests.ps1  # Unit tests
cd ci && .\e2e-with-backup.ps1     # E2E tests

# 5. Push (pre-push hooks run automatically)
git push
```

## 📖 Additional Documentation

- **[CI Implementation](ci/CI_IMPLEMENTATION.md)** - Detailed CI/CD setup guide
- **[CI Summary](ci/SUMMARY.md)** - Quick CI reference
- **[Playwright Testing](frontend/playwright/docs/testing_guide.md)** - E2E test guide
- **[API Documentation](backend/docs/API_DOCUMENTATION.md)** - Backend API reference
- **[Docker Guide](backend/DOCKER_README.md)** - Container management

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
