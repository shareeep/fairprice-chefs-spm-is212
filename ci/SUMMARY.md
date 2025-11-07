# CI/CD Quick Summary

**Strategy**: Local-first testing (pre-push hooks) + lean GitHub Actions CI.

---

## Current Setup

### 4 Scripts Available

**1. Setup Script (One-Time)**

- `install-hooks.sh/.ps1` - Installs Git pre-push hooks

**2. Local Testing Scripts (3 Scripts)**

- `pre-push-hook.sh/.ps1` - Automatic checks on every push (~3-4 min)
- `e2e-with-backup.sh/.ps1` - Manual E2E tests with DB backup/restore
- `run-all-unittests.sh/.ps1` - Ad-hoc unit tests for all services

### Pre-Push Hooks (Automatic, ~3-4 min)

- Frontend build + TypeScript compilation
- Backend unit tests (changed services only, 70% coverage)
- Full E2E suite with MongoDB backup/restore (~2 min)
- Secret scanning (Gitleaks)

**Setup**: Run `install-hooks.ps1` (Windows) or `install-hooks.sh` (Mac/Linux) once.

### GitHub Actions CI

- Backend unit tests (all 11 services, parallel, 70% coverage)
- Linting (warnings) + security (blocks merge)
- E2E tests (disabled - runs in pre-push instead)

### Test Coverage

- **Unit tests**: 11/17 services (comments, subtasks, recurring_tasks, users, 7 notification services)
- **Missing tests**: auth, projects, tasks, project_utils_service, reports-service, timesheet
- **E2E tests**: 8 test files (task-lifecycle, project-lifecycle, board-filters, reports, etc.)

---

## Why This Works

**Local-first approach**: Catches 90% of issues before push, fast feedback (~3-4 min vs waiting for CI).

**E2E as integration tests**: Testing against live MongoDB Atlas = real integration testing without test DB overhead.

**Smart resource usage**: Only tests changed services locally, full suite in CI.

---

## Future Improvements

**Could add** (in future - not critical, current setup works well):

1. **Scheduled E2E in CI** - Weekly comprehensive validation
2. **Unit tests for old services** - Add when refactoring auth, projects, tasks
3. **Staging environment** - Deploy PRs for testing before production
4. **Contract testing** - API schema validation between services

**Current philosophy**: Fast local feedback > comprehensive CI. Preferred by the team.

---

## Quick Commands

**Run all backend unit tests:**

```powershell
# Windows
.\ci\run-all-unittests.ps1

# Mac/Linux
./ci/run-all-unittests.sh
```

**Run pre-push manually:**

```powershell
# Windows
.\ci\pre-push-hook.ps1

# Mac/Linux
./ci/pre-push-hook.sh
```

**Run E2E with backup/restore:**

```powershell
# Windows
.\ci\e2e-with-backup.ps1

# Mac/Linux
./ci/e2e-with-backup.sh
```

**Format code:**

```bash
cd backend/[service]
black .
ruff check --fix .
```

**Skip pre-push (emergency):**

```bash
git push --no-verify
```

---

## Documentation

- **[README.md](README.md)** - Quick reference and setup
- **[CI_IMPLEMENTATION.md](CI_IMPLEMENTATION.md)** - Detailed guide with troubleshooting
- **[backend/mongo-backup/README.md](../backend/mongo-backup/README.md)** - Backup/restore commands

---
