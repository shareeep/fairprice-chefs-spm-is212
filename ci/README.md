# CI/CD Documentation

Continuous Integration and Testing automation for FairPrice SPM.

---

## 📋 Overview

This directory contains **4 main scripts** for local testing and CI/CD automation:

### 1. Setup Script (One-Time Installation)

- `install-hooks.sh` / `install-hooks.ps1` - Installs Git pre-push hooks

### 2. Local Testing Scripts (3 Scripts)

- `run-all-unittests.sh` / `run-all-unittests.ps1` - Run all backend unit tests ad-hoc
- `e2e-with-backup.sh` / `e2e-with-backup.ps1` - Run E2E tests with database backup/restore
- `pre-push-hook.sh` / `pre-push-hook.ps1` - Automated checks before every push

### GitHub Actions Workflows (`.github/workflows/`)

- ✅ **Backend Unit Tests** - Active, runs on push/PR
- ✅ **Lint & Security** - Active, runs on push/PR
- 🚧 **E2E Tests** - Planned, currently disabled (manual trigger only)

---

## 📚 Quick Links

- **[CI_IMPLEMENTATION.md](CI_IMPLEMENTATION.md)** - Technical implementation details, architecture decisions
- **[SUMMARY.md](SUMMARY.md)** - High-level overview and CI/CD philosophy

---

## Table of Contents

1. [Setup (One-Time Installation)](#1-setup-one-time-installation)
2. [Local Testing Scripts](#2-local-testing-scripts)
3. [GitHub Actions CI](#3-github-actions-ci)
4. [When to Use Which Script](#when-to-use-which-script)

---

## 1. Setup (One-Time Installation)

Install Git pre-push hooks to enable automated testing before every push.

**Windows:**

```powershell
cd ci
.\install-hooks.ps1
```

**Mac/Linux:**

```bash
cd ci
chmod +x install-hooks.sh
chmod +x pre-push-hook.sh
./install-hooks.sh
```

**What it does:**

- Copies `pre-push-hook.sh` (or `.ps1`) to `.git/hooks/pre-push`
- Makes the hook executable
- Hook runs automatically on every `git push` (any branch)

**To disable:** `git push --no-verify` (emergency only)

---

## 2. Local Testing Scripts

Three scripts for different testing scenarios:

### A. Pre-Push Hook (Automatic on Every Push)

**File:** `pre-push-hook.sh` / `pre-push-hook.ps1`

**Runs automatically** when you push to any branch (after running `install-hooks` script).

#### What It Does (6 steps, ~3-4 minutes)

1. **Frontend Build** - TypeScript compilation, Vite production build
2. **Backend Unit Tests** - Only changed services, 70% coverage required
3. **MongoDB Backup** - Creates backup before E2E tests
4. **Full E2E Suite** - Runs all Playwright tests (~2 min)
5. **MongoDB Restore** - Always restores (leaves no test data)
6. **Secret Scanning** - Gitleaks check (optional)

**Services tested:** 11/17 services have unit tests (comments, subtasks, recurring_tasks, users, 7 notification services)

**Skip if needed:** `git push --no-verify` (emergency only, not recommended)

---

### B. E2E Tests with Database Backup/Restore

**File:** `e2e-with-backup.sh` / `e2e-with-backup.ps1`

**Purpose:** Run E2E tests manually without polluting the production database.

**When to use:**

- Testing specific E2E scenarios
- Debugging E2E test failures
- Validating E2E tests before pushing

**How to run:**

**Windows:**

```powershell
cd ci
.\e2e-with-backup.ps1

# Run specific test
.\e2e-with-backup.ps1 -TestPath "playwright/tests/task-lifecycle.spec.ts"
```

**Mac/Linux:**

```bash
cd ci
./e2e-with-backup.sh

# Run specific test
./e2e-with-backup.sh --test=playwright/tests/task-lifecycle.spec.ts
```

**What it does:**

1. 📦 Backs up MongoDB to `backend/mongo-backup/backups/`
2. 🧪 Runs Playwright E2E tests (all or specific test)
3. 🔄 Always restores database (clean state guaranteed)

**Requirements:**

- Backend services running (`docker-compose up -d`)
- Frontend dev server running (`bun run dev`)
- Valid MongoDB connection

---

### C. All Backend Unit Tests (Ad-Hoc)

**File:** `run-all-unittests.sh` / `run-all-unittests.ps1`

**Purpose:** Run all backend unit tests manually with coverage reporting.

**When to use:**

- Validating changes across multiple services
- Checking overall test coverage
- Debugging test failures locally
- CI/CD troubleshooting

**How to run:**

**Windows:**

```powershell
cd ci
.\run-all-unittests.ps1
```

**Mac/Linux:**

```bash
cd ci
./run-all-unittests.sh
```

**What it does:**

1. 📦 Creates isolated virtual environments for each service
2. 🧪 Runs all unit tests with coverage (70% minimum)
3. 📊 Displays summary table with results and coverage percentages
4. ⚡ Caches dependencies for faster subsequent runs

**Output:**

- Summary table showing pass/fail status for all services
- Coverage percentages for each service
- Total duration and statistics

**Note:** Does NOT require database backup/restore (unit tests use mocks)

---

## 3. GitHub Actions CI

Runs automatically on push to `dev/ci` or `main`, and on PRs to `main`.

Located in `.github/workflows/` directory.

### ✅ Active Workflows

**1. Backend Unit Tests** (`.github/workflows/backend-tests.yml`)

- **Triggers:** Push to `dev/ci` or `main`, PRs to `main`
- **What it does:**
  - Tests all 11 services with unit tests in parallel
  - Requires 70% code coverage minimum
  - Uploads coverage reports (HTML + JSON artifacts, 7-day retention)
- **Status:** Blocking (must pass to merge)

**2. Lint & Security** (`.github/workflows/lint-security.yml`)

- **Triggers:** Push to `dev/ci` or `main`, PRs to `main`
- **What it does:**
  - **Frontend:** Build (blocking), ESLint (warnings), TypeScript (warnings)
  - **Backend:** Ruff + Black linting (warnings only) for 9 services
  - **Security:** Gitleaks secret scanning (blocking)
- **Status:** Partially blocking (build + secrets block, linting warns)

### 🚧 Planned Workflows

**3. E2E Tests** (`.github/workflows/e2e-tests.yml`)

- **Status:** Disabled (manual trigger only via workflow_dispatch)
- **Reason:** E2E tests run in pre-push hooks instead (local-first approach)
- **Future:** Could enable for scheduled runs (weekly validation) or staging deployment
- **Requires:** Docker Compose or dedicated staging environment setup

### Merge Requirements

- ✅ **Blocking:** Frontend build fails, secrets detected, backend unit tests fail
- ⚠️ **Warning Only:** Linting issues (doesn't block merge)

---

## 4. When to Use Which Script

| Scenario | Script to Use | Why |
|----------|---------------|-----|
| **Pushing code to any branch** | Pre-push hook (automatic) | Catches issues before they reach remote |
| **Testing specific E2E scenario** | `e2e-with-backup.sh/.ps1` | Safe testing without polluting database |
| **Checking all backend tests** | `run-all-unittests.sh/.ps1` | Quick validation of all services |
| **Debugging test failure** | `run-all-unittests.sh/.ps1` or `e2e-with-backup.sh/.ps1` | Isolated testing with detailed output |
| **Initial setup** | `install-hooks.sh/.ps1` | One-time installation of pre-push hooks |

---

## 📖 Additional Documentation

### Detailed Documentation

- **[CI_IMPLEMENTATION.md](CI_IMPLEMENTATION.md)** - Technical details, architecture, implementation decisions
  - How scripts work internally
  - Virtual environment management
  - Coverage requirements
  - Troubleshooting guide
  
- **[SUMMARY.md](SUMMARY.md)** - High-level overview and philosophy
  - CI/CD strategy
  - Local-first testing approach
  - Team workflow recommendations

### Service-Specific Testing

For individual service testing instructions:

- **Backend:** See `backend/README.md` for manual service testing
- **Frontend:** See `frontend/README.md` for E2E testing details
- **Database Backup:** See `backend/mongo-backup/README.md` for manual backup/restore

---

## 🔧 Configuration Files

| File | Purpose |
|------|---------|
| `.ruff.toml` | Python linting configuration (Ruff + Black) |
| `.github/workflows/*.yml` | GitHub Actions workflow definitions |
| `.git/hooks/pre-push` | Installed pre-push hook (after running install script) |

---

## 🐛 Troubleshooting

**Pre-push hook not running?**

- Run `install-hooks.sh/.ps1` again
- Check `.git/hooks/pre-push` exists and is executable

**Tests failing locally but passing in CI?**

- Check Python/Node versions match CI
- Ensure MongoDB connection is correct
- Verify all dependencies installed

**E2E tests hanging or not finishing?**

- Check backend services are running (`docker-compose ps`)
- Verify frontend dev server is on port 5173
- See Playwright config: `frontend/playwright.config.ts`

**For more troubleshooting:** See [CI_IMPLEMENTATION.md](CI_IMPLEMENTATION.md#troubleshooting)

---

## 📈 Test Coverage

**Current Status:**

- **Backend Services:** 11/17 services have unit tests (65% coverage)
  - ✅ With tests: comments, subtasks, recurring_tasks, users, 7 notification services
  - ❌ Without tests: auth, projects, tasks, project_utils, reports, timesheet, team-summary
- **Coverage Requirement:** 70% minimum per service
- **Frontend E2E:** Full coverage via Playwright tests

**Services Without Tests:** See `backend/README.md` for list
