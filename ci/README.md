# CI/CD Documentation

Quick reference for CI/CD setup, testing, and workflow automation.

**For detailed troubleshooting and technical details, see [CI_IMPLEMENTATION.md](CI_IMPLEMENTATION.md)**

---

## Table of Contents

1. [Pre-Push Hooks (Automatic Testing)](#pre-push-hooks-automatic-testing)
2. [Manual E2E Testing](#manual-e2e-testing)
3. [GitHub Actions CI](#github-actions-ci)
4. [Linting & Formatting](#linting--formatting)
5. [Future Improvements](#future-improvements)

---

## Pre-Push Hooks (Automatic Testing)

**Runs automatically before every `git push`** - catches issues before they reach CI.

### One-Time Setup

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

### What It Does (5 steps, ~3-4 minutes)

1. **Frontend Build** - TypeScript compilation, Vite production build
2. **Backend Unit Tests** - Only changed services, 70% coverage required
3. **MongoDB Backup** - Creates backup before E2E tests
4. **Full E2E Suite** - Runs all Playwright tests (~2 min)
5. **MongoDB Restore** - Always restores (leaves no test data)
6. **Secret Scanning** - Gitleaks check (optional)

**Services tested:** 11/17 services have unit tests (comments, subtasks, recurring_tasks, users, notification services)

**Skip if needed:** `git push --no-verify` (emergency only)

---

## Manual E2E Testing

Run E2E tests manually with automatic database backup/restore.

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

1. Backs up MongoDB to `backend/mongo-backup/backups/`
2. Runs Playwright E2E tests
3. Always restores database (clean state guaranteed)

**Manual backup/restore:** See `backend/mongo-backup/README.md`

---

## GitHub Actions CI

Runs automatically on push to `dev/ci` or `main`, and on PRs to `main`.

### Workflows

**1. Backend Unit Tests** (`.github/workflows/backend-tests.yml`)

- Tests all 11 services with unit tests in parallel
- Requires 70% code coverage
- Uploads coverage reports (HTML + JSON artifacts, 7 days retention)

**2. Lint & Security** (`.github/workflows/lint-security.yml`)

- **Frontend:** Build (blocking), ESLint (warnings), TypeScript (warnings)
- **Backend:** Ruff + Black linting (warnings only) for 9 services
- **Security:** Gitleaks secret scanning (blocking)

**3. E2E Tests** (`.github/workflows/e2e-tests.yml`)

- Status: **Disabled** (manual trigger only)
- Requires: Docker Compose or staging environment setup
- Note: E2E runs in pre-push hooks instead (local-first approach)

### What Blocks Merges

- ✅ **Blocking:** Frontend build fails, secrets detected, backend tests fail
- ⚠️ **Warning:** Linting issues (doesn't block merge)

---

## Linting & Formatting

**Configuration:** `.ruff.toml` (Python backend), `eslint.config.js` (frontend)

### Backend (Python)

```bash
cd backend/tasks   # or any service

# Format with Black (auto-fixes)
black .

# Lint with Ruff (check + auto-fix simple issues)
ruff check --fix .
```

### Frontend (TypeScript/React)

```bash
cd frontend

# Lint with ESLint
bun run lint
bun run lint --fix  # Auto-fix simple issues
```

**Note:** Pre-push hooks run linting automatically. Most formatting/linting is handled by the hooks.

---

## Future Improvements

**Possible enhancements** (not critical, current setup works well):

1. **GitHub Actions E2E**
   - Currently disabled in favor of local pre-push testing
   - Could enable for scheduled runs (weekly validation)
   - Requires Docker Compose or staging environment setup

2. **Expand Unit Test Coverage**
   - 11/17 services have unit tests (65% services covered)
   - Add tests for: auth, projects, team-summary, timesheet, reports, project_utils

3. **Parallel E2E Tests**
   - Currently serial (workers: 1) to avoid race conditions
   - Could investigate parallel execution with better test isolation

4. **Staging Environment**
   - Deploy to staging on PRs to `main`
   - Run full integration tests before production

5. **Coverage Reports**
   - Frontend coverage tracking (currently backend only)
   - Trend analysis over time

**Philosophy:** Current setup prioritizes fast feedback (local pre-push) over comprehensive CI. Works well for small teams with 2-minute E2E suites.
