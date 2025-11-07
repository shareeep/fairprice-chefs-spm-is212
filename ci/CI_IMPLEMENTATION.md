# CI/CD Implementation Guide

**Current Testing Strategy & Workflows**
Last Updated: November 1, 2025

---

## Overview

**Strategy**: Local-first testing with pre-push hooks + lean GitHub Actions CI.

**Local (Pre-Push)**: 3-4 min - catches 90% of issues before push
**CI (GitHub Actions)**: 3-5 min - official gatekeeper, blocks merge on failure

---

## Pre-Push Hooks (Automatic)

Runs automatically before every `git push`. Can bypass with `git push --no-verify` (emergency only).

### What It Does (6 Steps)

1. **Frontend Build** - TypeScript + Vite production build
2. **Backend Unit Tests** - Only changed services, 70% coverage required
3. **MongoDB Backup** - Creates timestamped backup before E2E
4. **Full E2E Tests** - All Playwright tests (~2 min)
5. **MongoDB Restore** - Always restores (clean state)
6. **Secret Scan** - Gitleaks (optional)

### Services Tested (11/17)

**With tests**: comments, subtasks, recurring_tasks, users, notification/comments_email, notification/comments_inapp, notification/daily_digest, notification/notification_center, notification/notification_settings, notification/tasks_email, notification/tasks_inapp

**Without tests**: auth, projects, tasks, project_utils_service, reports-service, timesheet

### Setup (One-Time)

**Windows:**

```powershell
cd ci
.\install-hooks.ps1
```

**Mac/Linux:**

```bash
cd ci
chmod +x install-hooks.sh pre-push-hook.sh e2e-with-backup.sh
./install-hooks.sh
```

---

## GitHub Actions (Automatic)

Runs on push to `dev/ci`/`main` or PRs to `main`.

### 1. Backend Tests (`backend-tests.yml`)

- Runs all 11 services with tests in parallel
- Requires 70% coverage (fails if below)
- Uploads coverage reports (7 days retention)
- **Blocks merge if fails**

### 2. Lint & Security (`lint-security.yml`)

- **Frontend**: Build (blocking), ESLint + TypeScript (warnings)
- **Backend**: Ruff + Black linting (warnings only) for 9 services
- **Security**: Gitleaks secret scanning (blocking)
- **Blocks merge if**: Frontend build fails OR secrets detected

### 3. E2E Tests (`e2e-tests.yml`)

- Status: **Disabled** (manual trigger only)
- Runs in pre-push hooks instead (local-first approach)
- Could enable for scheduled weekly runs in future

---

## Test Coverage Summary

### Unit Tests: 11/17 Services (65%)

- All use fake/mock collections (true unit tests)
- 70% code coverage enforced
- Fast (<1 min per service)

**Missing**: auth, projects, tasks, project_utils_service, reports-service*, timesheet*
(*tests exist but in wrong location)

### E2E Tests: 8 Test Files

1. `task-lifecycle.spec.ts` - Create, edit, delete tasks
2. `subtask-lifecycle.spec.ts` - Subtask operations
3. `project-lifecycle.spec.ts` - Project CRUD
4. `board-filters.spec.ts` - Board filtering
5. `board-filters-advanced.spec.ts` - Complex filters
6. `hr-project-page.spec.ts` - HR-specific flows
7. `reports.spec.ts` - Report generation
8. `timesheet-hours.spec.ts` - Timesheet tracking

**Status**: Runs in pre-push hooks with automatic backup/restore. Not in CI (disabled).

**Testing approach**: E2E tests run against live MongoDB Atlas with isolated test accounts. This serves as integration testing for cloud-first architecture.

---

## Common Tasks

### Run Tests Locally

**All backend unit tests (ad-hoc):**

```powershell
# Windows
cd ci
.\run-all-unittests.ps1

# Mac/Linux
cd ci
./run-all-unittests.sh
```

**Frontend build:**

```bash
cd frontend
bun run build
```

**Backend tests (specific service):**

```bash
cd backend/comments  # or any service
pytest -v --cov=. --cov-report=term-missing --cov-fail-under=70
```

**E2E tests with backup/restore:**

```powershell
# Windows
cd ci
.\e2e-with-backup.ps1

# Mac/Linux
cd ci
./e2e-with-backup.sh
```

### Format/Lint Code

**Backend:**

```bash
cd backend/tasks  # or any service
black .              # Auto-format
ruff check --fix .   # Lint + auto-fix simple issues
```

**Frontend:**

```bash
cd frontend
bun run lint
bun run lint --fix  # Auto-fix simple issues
```

### Manual Pre-Push Check

```powershell
# Windows
.\ci\pre-push-hook.ps1

# Mac/Linux
./ci/pre-push-hook.sh
```

---

## Troubleshooting

### "Coverage below 70%"

```bash
cd backend/[service]
pytest -v --cov=. --cov-report=term-missing
# Add tests for lines marked with "!!!!!"
```

### "Frontend build failed"

```bash
cd frontend
bun run type-check  # Check TypeScript errors
bun run build       # Try build
# Fix errors shown
```

### "Tests pass locally but fail in pre-push"

```bash
# Clean virtual environment
cd backend/[service]
rm -rf .venv_ci     # Mac/Linux
rmdir /s .venv_ci   # Windows
# Try push again
```

### "Secrets detected"

- Don't commit API keys, passwords, tokens
- Use `.env` files (add to `.gitignore`)
- Set environment variables in deployment

### Bypass Pre-Push (Emergency)

```bash
git push --no-verify
# WARNING: CI will still run and may fail
```

---

## CI Minutes Usage

**Current usage per push**: ~34 min

- Backend tests: ~22 min (11 services × 2 min)
- Lint & security: ~12 min

**Monthly estimate** (20 pushes): 680 min / 2000 min free = 34% usage ✅

---

## Future Improvements

**Possible enhancements** (not critical, current setup works):

1. **Scheduled E2E in CI** - Weekly comprehensive validation
2. **Expand unit test coverage** - Add tests for 6 remaining services
3. **Staging environment** - Deploy PRs to staging for testing
4. **Frontend coverage** - Track coverage (currently backend only)
5. **Contract testing** - API schema validation between services

**Current philosophy**: Fast local feedback (pre-push) > comprehensive CI. Works well for small teams with 2-minute E2E suites.

---

## Key Files

```
ci/
├── README.md                      # Quick reference and overview
├── CI_IMPLEMENTATION.md           # Detailed guide (this file)
├── SUMMARY.md                     # High-level strategy summary
├── install-hooks.ps1/sh           # Hook installation (setup)
├── pre-push-hook.ps1/sh           # Pre-push logic (automatic)
├── e2e-with-backup.ps1/sh         # Manual E2E runner
├── run-all-unittests.ps1/sh       # Run all backend unit tests
└── .ruff.toml                     # Python linting config

.github/workflows/
├── backend-tests.yml              # Unit tests (CI)
├── lint-security.yml              # Linting + security (CI)
└── e2e-tests.yml                  # E2E tests (disabled)

backend/mongo-backup/
├── backup.py                      # MongoDB backup script
├── restore.py                     # MongoDB restore script
└── README.md                      # Backup/restore docs
```

---

## Best Practices

**DO:**

- ✅ Install pre-push hooks (one-time setup)
- ✅ Run tests locally before pushing
- ✅ Write tests for new features (70% coverage)
- ✅ Use environment variables for secrets
- ✅ Check CI logs when builds fail

**DON'T:**

- ❌ Bypass pre-push regularly (defeats the purpose)
- ❌ Commit secrets (API keys, passwords)
- ❌ Push broken code to main (use feature branches)
- ❌ Ignore linting warnings (fix them eventually)
- ❌ Force push without team coordination

---
