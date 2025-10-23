# CI Setup for FairPrice SPM

### ⚙️ Configuration

- **[.ruff.toml](.ruff.toml)** - Python linting configuration (shared across all backend services)

## 🎯 Quick Commands

### Run All Tests (Windows)

```powershell
cd ci
.\verify-local.ps1 all
```

### Run All Tests (Mac/Linux)

```bash
cd ci
./verify-local.sh all
```

### Run Specific Tests

```powershell
# Just frontend
.\verify-local.ps1 frontend

# Just backend
.\verify-local.ps1 backend

# Just security checks
.\verify-local.ps1 security
```

## 🛠️ Linter & Formatter Quick Reference

### Backend (Python)

```bash
# Navigate to any service directory first
cd backend/tasks   # or projects, auth, users, etc.

# BLACK (Auto-formatter) - Fixes formatting automatically
black --diff .       # Preview changes (safe, no modifications)
black --check .      # Check if formatting needed (safe)
black .              # Apply formatting changes
black filename.py    # Fix specific file

# RUFF (Linter) - Reports code quality issues
ruff check .         # Check all files (read-only)
ruff check --fix .   # Auto-fix simple issues (imports, etc.)
# Note: Some Ruff errors need manual fixes (like bare except, logic issues)
```

### Frontend (TypeScript/React)

```bash
cd frontend

# ESLINT (Linter) - Reports code quality issues
bun run lint         # Check all files (read-only)
bun run lint --fix   # Auto-fix simple issues
# Note: Type errors and complex issues need manual fixes
```

### When to Use What?

- **Black --diff**: Preview changes first (safe, recommended!)
- **Black**: Always run first → auto-fixes formatting (no manual work!)
- **Ruff --fix**: Run second → auto-fixes imports/simple issues
- **Manual fixes**: For remaining Ruff/ESLint errors (like `any` types, bare except)
- **ESLint --fix**: Can auto-fix some frontend issues, but most need manual work

### Safe Workflow (Recommended)

```bash
# 1. Preview what will change
black --diff .
ruff check .

# 2. Apply auto-fixes
black .
ruff check --fix .

# 3. Review changes
git diff

# 4. Manually fix remaining issues
# (edit files based on remaining Ruff/ESLint errors)
```
