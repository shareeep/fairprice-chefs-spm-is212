# 🚀 Quick Reference - Auto-fix Tool

## What is this?

The `autofix` script automatically fixes common linting issues and creates a detailed report of problems that need manual review.

## Usage

### Windows (PowerShell)

```powershell
cd ci

# Fix all backend services
.\autofix.ps1 all

# Fix specific service
.\autofix.ps1 projects
```

### Mac/Linux (Bash)

```bash
cd ci

# Make executable (first time only)
chmod +x autofix.sh

# Fix all backend services
./autofix.sh all

# Fix specific service
./autofix.sh projects
```

## What It Does

### ✅ Auto-fixes (No manual work needed)

1. **Code formatting** with Black
   - Fixes indentation, line length, quote styles
   - Makes code consistent across the project

2. **Import sorting** with Ruff
   - Organizes import statements
   - Removes unused imports
   - Groups standard lib, third-party, and local imports

3. **Simple linting issues** with Ruff
   - Removes trailing whitespace
   - Fixes simple syntax issues
   - Modernizes code patterns

### 📝 Creates Report (Needs your review)

Issues that **cannot** be auto-fixed are saved to:
```
ci/docs/ci-local-logs/unfixable-errors_<timestamp>.md
```

The report includes:
- List of all unfixable errors
- Exact file locations and line numbers
- **Ready-to-use Copilot prompts** for fixing each issue

## Example Workflow

```powershell
# 1. Run auto-fix
cd ci
.\autofix.ps1 all

# Output:
# ============================================================
#   Auto-fixing: projects
# ============================================================
# [✓] Black reformatted 3 file(s)
# [✓] Ruff auto-fixed 2 issue(s)
# [!] 16 unfixable issue(s) remain - saved to report

# 2. Open the report
code docs\ci-local-logs\unfixable-errors_2025-10-21_14-30-45.md

# 3. Copy Copilot prompt from the report
# Example prompt from report:
# "Fix these ruff linting errors in backend/projects/. Focus on:
#  - DTZ errors: Replace datetime.utcnow() with datetime.now(timezone.utc)"

# 4. Use Copilot to fix remaining issues
# (Copilot will read the report and fix the issues)

# 5. Verify all fixes
.\verify-local.ps1 backend

# 6. Commit changes
git add .
git commit -m "fix: auto-fix linting issues"
```

## Report Format

The generated report looks like this:

```markdown
## 📦 Service: projects

### ❌ Unfixable Issues (16)

[Detailed error output with file names and line numbers]

💡 Copilot Prompt:
Fix these ruff linting errors in backend/projects/. Focus on:
- DTZ errors: Replace datetime.utcnow() with datetime.now(timezone.utc)
- N805 errors: These are false positives for Pydantic validators (can ignore)
- B904 errors: Add 'from err' or 'from None' to raise statements
```

## Common Unfixable Issues

### 1. Datetime Timezone Issues (DTZ)

**Problem:**
```python
now = datetime.utcnow()  # ❌ Naive datetime
```

**Fix:**
```python
from datetime import datetime, timezone
now = datetime.now(timezone.utc)  # ✅ Timezone-aware
```

### 2. Exception Chaining (B904)

**Problem:**
```python
try:
    risky_operation()
except ValueError:
    raise CustomError("Failed")  # ❌ Missing 'from'
```

**Fix:**
```python
try:
    risky_operation()
except ValueError as err:
    raise CustomError("Failed") from err  # ✅ With 'from'
```

### 3. Pydantic Validators (N805) - Can Ignore

**"Problem":**
```python
@field_validator("user_id")
def _user_id_to_str(cls, v):  # ❌ Ruff thinks 'cls' should be 'self'
    return str(v)
```

**Reality:** This is correct! Pydantic validators use `cls`. You can:
- Ignore this warning (add to `.ruff.toml`)
- Or suppress per-file

## Prerequisites

Make sure these are installed:

```bash
pip install ruff black
```

## Tips

### Run before committing
```powershell
# Auto-fix → Review → Verify → Commit
.\autofix.ps1 all
.\verify-local.ps1 all
git commit -m "fix: linting issues"
```

### Target specific service
```powershell
# Only fix the service you're working on
.\autofix.ps1 projects
```

### Check report location
```powershell
# Reports are timestamped
ls docs\ci-local-logs\
```

## Troubleshooting

### "ruff: command not found"
```bash
pip install ruff
```

### "black: command not found"
```bash
pip install black
```

### "Permission denied" (Linux/Mac)
```bash
chmod +x autofix.sh
```

### Script runs but no fixes
- All your code might already be compliant! ✅
- Or tools aren't installed (`pip install ruff black`)

## See Also

- `verify-local.ps1` / `verify-local.sh` - Verify all checks pass
- `.ruff.toml` - Ruff configuration
- `docs/readme.md` - Full CI documentation
