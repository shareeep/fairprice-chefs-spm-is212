#!/bin/bash
# Pre-Push Hook - Fast CI checks before pushing (Mac/Linux)
# This runs automatically when you push (GitHub Desktop or command line)
# To skip: git push --no-verify

set -e
FAILURE_COUNT=0

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
GRAY='\033[0;37m'
NC='\033[0m' # No Color

print_header() {
    echo ""
    echo -e "${CYAN}========================================${NC}"
    echo -e "${CYAN}  $1${NC}"
    echo -e "${CYAN}========================================${NC}"
}

print_success() {
    echo -e "${GREEN}[PASS] $1${NC}"
}

print_error() {
    echo -e "${RED}[FAIL] $1${NC}"
    FAILURE_COUNT=$((FAILURE_COUNT + 1))
}

print_header "Pre-Push Checks"
echo -e "${YELLOW}Running comprehensive checks before push...${NC}"
echo "(Use 'git push --no-verify' to skip if needed)"
echo ""

START_TIME=$(date +%s)
REPO_ROOT=$(git rev-parse --show-toplevel)

# Detect Python and pip commands
if command -v python3 &> /dev/null; then
    PYTHON_CMD="python3"
    PIP_CMD="python3 -m pip"
elif command -v python &> /dev/null; then
    PYTHON_CMD="python"
    PIP_CMD="python -m pip"
else
    echo -e "${RED}Error: Python not found. Please install Python 3.${NC}"
    exit 1
fi

# ============================================
# Get all changed files once (reuse for all checks)
# ============================================
# Determine the remote branch being pushed to
CURRENT_BRANCH=$(git rev-parse --abbrev-ref HEAD)
REMOTE_BRANCH="origin/${CURRENT_BRANCH}"

# Check if remote branch exists, otherwise fall back to origin/main
if ! git rev-parse --verify "$REMOTE_BRANCH" >/dev/null 2>&1; then
    REMOTE_BRANCH="origin/main"
fi

# Compare against the remote branch being pushed to
ALL_CHANGED_FILES=$(git diff --name-only "${REMOTE_BRANCH}...HEAD" 2>/dev/null)

# If that fails or returns nothing, check working directory changes
if [ -z "$ALL_CHANGED_FILES" ]; then
    ALL_CHANGED_FILES=$(git diff --name-only HEAD 2>/dev/null)
fi

# ============================================
# 1. Frontend Build (CRITICAL - must pass)
# ============================================
print_header "1/5: Frontend Build"

# Check if frontend files changed
echo -e "${YELLOW}Checking for frontend changes...${NC}"

FRONTEND_CHANGED=false
while IFS= read -r file; do
    if [[ $file == frontend/* ]]; then
        FRONTEND_CHANGED=true
        break
    fi
done <<< "$ALL_CHANGED_FILES"

if [ "$FRONTEND_CHANGED" = false ]; then
    echo -e "${GRAY}No frontend changes detected, skipping build${NC}"
    echo ""
else
    echo -e "${CYAN}Frontend changes detected, building...${NC}"
    echo ""
    
    cd "$REPO_ROOT/frontend"

    # Run build and show output
    bun run build
    BUILD_EXIT_CODE=$?

    echo ""
    if [ $BUILD_EXIT_CODE -eq 0 ]; then
        print_success "Frontend build passed"
    else
        print_error "Frontend build failed (exit code: $BUILD_EXIT_CODE)"
    fi

    cd "$REPO_ROOT"
fi

# ============================================
# 2. Backend Unit Tests & Coverage (70% minimum)
# ============================================
print_header "2/5: Backend Unit Tests & Coverage"

# Define services array first (needed for changed service detection)
# Only services WITH tests - aligned with .github/workflows/backend-tests.yml
SERVICES=(
    "comments"
    "subtasks"
    "recurring_tasks"
    "users"
    "notification/comments_email"
    "notification/comments_inapp"
    "notification/daily_digest"
    "notification/notification_center"
    "notification/notification_settings"
    "notification/tasks_email"
    "notification/tasks_inapp"
)
# Services WITHOUT tests (skipped):
# - auth
# - projects
# - tasks
# - project_utils_service
# - reports-service (tests in backend/tests/ folder)
# - timesheet (tests in backend/tests/ folder)
# - team-summary-service (tests in backend/tests/ folder)

# Get list of changed files in backend (reuse previously fetched files)
echo -e "${YELLOW}Detecting changed services...${NC}"

# Extract unique service names from changed files
CHANGED_SERVICES=()
while IFS= read -r file; do
    if [[ $file == backend/* ]]; then
        # Remove "backend/" prefix
        relpath="${file#backend/}"
        # Check against each known service
        for service in "${SERVICES[@]}"; do
            if [[ "$relpath" == "$service"* ]]; then
                # Ensure match is for the service directory, not just a prefix (e.g., "tasks" vs "tasks_extra")
                if [[ "$relpath" == "$service" ]] || [[ "${relpath#$service}" == /* ]]; then
                    if [[ ! " ${CHANGED_SERVICES[@]} " =~ " ${service} " ]]; then
                        CHANGED_SERVICES+=("$service")
                    fi
                fi
            fi
        done
    fi
done <<< "$ALL_CHANGED_FILES"

if [ ${#CHANGED_SERVICES[@]} -eq 0 ]; then
    echo -e "${GRAY}No backend services with tests were changed, skipping tests${NC}"
    echo ""
else
    echo -e "${CYAN}Testing changed services: ${CHANGED_SERVICES[*]}${NC}"
    echo ""
fi
TESTS_PASSED=()
TESTS_FAILED=()
TESTS_SKIPPED=()
TESTS_NO_TEST_FILES=()

for service in "${SERVICES[@]}"; do
    # Skip if no backend changes at all, OR if this specific service wasn't changed
    if [ ${#CHANGED_SERVICES[@]} -eq 0 ] || [[ ! " ${CHANGED_SERVICES[@]} " =~ " ${service} " ]]; then
        TESTS_SKIPPED+=("$service")
        continue
    fi
    
    SERVICE_PATH="$REPO_ROOT/backend/$service"
    
    if [ ! -d "$SERVICE_PATH" ]; then
        continue
    fi
    
    cd "$SERVICE_PATH"
    
    # Check if tests exist
    HAS_TESTS=false
    if [ -d "tests" ] && [ -n "$(find tests -name 'test_*.py' -type f 2>/dev/null)" ]; then
        HAS_TESTS=true
    elif [ -n "$(ls test_*.py 2>/dev/null)" ]; then
        HAS_TESTS=true
    fi
    
    if [ "$HAS_TESTS" = true ]; then
        echo -e "${YELLOW}  Testing $service...${NC}"
        
        # Create/activate virtual environment
        VENV_PATH=".venv_ci"
        REQ_HASH_FILE="$VENV_PATH/.req_hash"
        NEEDS_INSTALL=false
        
        if [ ! -d "$VENV_PATH" ]; then
            echo -e "${GRAY}    → Creating virtual environment...${NC}"
            $PYTHON_CMD -m venv "$VENV_PATH" > /dev/null 2>&1
            NEEDS_INSTALL=true
        else
            # Check if requirements.txt changed
            if [ -f "requirements.txt" ]; then
                CURRENT_HASH=$(md5sum requirements.txt 2>/dev/null | cut -d' ' -f1 || md5 -q requirements.txt 2>/dev/null)
                if [ -f "$REQ_HASH_FILE" ]; then
                    SAVED_HASH=$(cat "$REQ_HASH_FILE")
                    if [ "$SAVED_HASH" != "$CURRENT_HASH" ]; then
                        NEEDS_INSTALL=true
                        echo -e "${GRAY}    → Requirements changed, reinstalling...${NC}"
                    fi
                else
                    NEEDS_INSTALL=true
                fi
            fi
        fi
        
        # Activate virtual environment
        source "$VENV_PATH/bin/activate"
        
        # Install dependencies only if needed
        if [ "$NEEDS_INSTALL" = true ]; then
            echo -e "${GRAY}    → Installing dependencies...${NC}"
            # Temporarily disable exit on error for pip install
            set +e
            pip install -r requirements.txt 2>&1 | grep -E "Collecting|Downloading|Installing|Successfully installed" | sed 's/^/      /'
            PIP_DEPS_EXIT=$?
            pip install pytest pytest-cov 2>&1 | grep -E "Collecting|Downloading|Installing|Successfully installed" | sed 's/^/      /'
            PIP_PYTEST_EXIT=$?
            
            # Save hash if install succeeded
            if [ $PIP_DEPS_EXIT -eq 0 ] && [ $PIP_PYTEST_EXIT -eq 0 ] && [ -f "requirements.txt" ]; then
                CURRENT_HASH=$(md5sum requirements.txt 2>/dev/null | cut -d' ' -f1 || md5 -q requirements.txt 2>/dev/null)
                echo "$CURRENT_HASH" > "$REQ_HASH_FILE"
            fi
            set -e
        else
            echo -e "${GRAY}    → Using cached dependencies${NC}"
            PIP_DEPS_EXIT=0
            PIP_PYTEST_EXIT=0
        fi
        
        # Check if pip install failed
        if [ $PIP_DEPS_EXIT -ne 0 ] || [ $PIP_PYTEST_EXIT -ne 0 ]; then
            echo -e "${RED}    [FAIL] $service - Failed to install dependencies${NC}"
            TESTS_FAILED+=("$service")
            FAILURE_COUNT=$((FAILURE_COUNT + 1))
            deactivate
        else
            # Run tests with coverage and show live output
            echo -e "${GRAY}    → Running tests with coverage...${NC}"
            set +e
            
            # Show test output in real-time
            OUTPUT=$(mktemp)
            pytest -v --tb=short --cov=. --cov-report=term-missing --cov-fail-under=70 2>&1 | tee "$OUTPUT" | grep -E "^test_|PASSED|FAILED|ERROR|::" | sed 's/^/      /'
            PYTEST_EXIT=$?
            
            set -e
            
            if [ $PYTEST_EXIT -eq 0 ]; then
                echo -e "${GREEN}    [PASS] $service passed (>=70% coverage)${NC}"
                TESTS_PASSED+=("$service")
            else
                echo -e "${RED}    [FAIL] $service failed (tests or coverage < 70%)${NC}"
                # Show full output on failure
                cat "$OUTPUT"
                TESTS_FAILED+=("$service")
                FAILURE_COUNT=$((FAILURE_COUNT + 1))
            fi
            
            rm -f "$OUTPUT"
            
            # Deactivate virtual environment
            deactivate
        fi
    else
        TESTS_NO_TEST_FILES+=("$service")
    fi
    
    cd "$REPO_ROOT"
done

echo ""
TOTAL_TESTED=$((${#TESTS_PASSED[@]} + ${#TESTS_FAILED[@]}))
if [ $TOTAL_TESTED -eq 0 ] && [ ${#CHANGED_SERVICES[@]} -eq 0 ]; then
    echo -e "${GRAY}  No backend tests run (no changes detected)${NC}"
else
    echo -e "${CYAN}  Results: ${#TESTS_PASSED[@]} passed, ${#TESTS_FAILED[@]} failed, ${#TESTS_SKIPPED[@]} skipped${NC}"
fi

if [ ${#TESTS_PASSED[@]} -gt 0 ]; then
    echo -e "${GREEN}  [PASS] Passed: ${TESTS_PASSED[*]}${NC}"
fi
if [ ${#TESTS_FAILED[@]} -gt 0 ]; then
    echo -e "${RED}  [FAIL] Failed: ${TESTS_FAILED[*]}${NC}"
fi
if [ ${#TESTS_SKIPPED[@]} -gt 0 ]; then
    echo -e "${YELLOW}  [SKIP] No changes: ${TESTS_SKIPPED[*]}${NC}"
fi
if [ ${#TESTS_NO_TEST_FILES[@]} -gt 0 ]; then
    echo -e "${GRAY}  [SKIP] No tests: ${TESTS_NO_TEST_FILES[*]}${NC}"
fi

# ============================================
# 3. MongoDB Backup
# ============================================
print_header "3/5: MongoDB Backup"

echo -e "${CYAN}Creating database backup before E2E tests...${NC}"
cd "$REPO_ROOT/backend/mongo-backup" || exit 1

# Create/activate virtual environment for backup
BACKUP_VENV=".venv_backup"
if [ ! -d "$BACKUP_VENV" ]; then
    echo -e "${GRAY}   → Creating virtual environment for backup...${NC}"
    $PYTHON_CMD -m venv "$BACKUP_VENV" > /dev/null 2>&1
    source "$BACKUP_VENV/bin/activate"
    echo -e "${GRAY}   → Installing backup dependencies...${NC}"
    pip install -q -r requirements.txt > /dev/null 2>&1
else
    source "$BACKUP_VENV/bin/activate"
fi

if $PYTHON_CMD backup.py; then
    print_success "Database backed up successfully"
    BACKUP_SUCCESS=true
else
    BACKUP_EXIT_CODE=$?
    print_error "Database backup failed (exit code: $BACKUP_EXIT_CODE)"
    echo ""
    echo -e "${YELLOW}TIP: Check your MongoDB connection in backend/.env${NC}"
    FAILURE_COUNT=$((FAILURE_COUNT + 1))
    BACKUP_SUCCESS=false
fi

deactivate
cd "$REPO_ROOT" || exit 1

# ============================================
# 4. E2E Tests (full suite ~2 min)
# ============================================
print_header "4/5: E2E Tests"

echo -e "${CYAN}Running full E2E test suite...${NC}"
echo -e "${YELLOW}NOTE: This requires backend services running (Docker Compose)${NC}"
echo ""

cd "$REPO_ROOT/frontend" || exit 1

E2E_EXIT_CODE=0

# Check if Playwright is installed
if [ ! -d "node_modules/@playwright" ]; then
    echo -e "${YELLOW}WARNING: Playwright not installed. Run: bun install${NC}"
    echo -e "${GRAY}   Skipping E2E tests for now...${NC}"
    echo ""
# Check if auth state exists
elif [ ! -f "playwright/.auth/manager.json" ]; then
    echo -e "${YELLOW}WARNING: Auth state not found. Run: bunx playwright test --project=setup${NC}"
    echo -e "${GRAY}   Skipping E2E tests for now...${NC}"
    echo ""
else
    # Run full E2E suite
    if bunx playwright test --project=chromium; then
        echo ""
        print_success "E2E tests passed"
    else
        E2E_EXIT_CODE=$?
        echo ""
        print_error "E2E tests failed (exit code: $E2E_EXIT_CODE)"
        echo ""
        echo -e "${YELLOW}TIP: Make sure backend services are running:${NC}"
        echo -e "${GRAY}   cd backend && docker-compose up -d${NC}"
        FAILURE_COUNT=$((FAILURE_COUNT + 1))
    fi
fi

cd "$REPO_ROOT" || exit 1

# ============================================
# Always restore database after E2E tests
# ============================================
echo ""
echo -e "${CYAN}Restoring database from backup...${NC}"
cd "$REPO_ROOT/backend/mongo-backup" || exit 1

# Only restore if backup was successful
if [ "$BACKUP_SUCCESS" = true ]; then
    # Reuse the same virtual environment
    source "$BACKUP_VENV/bin/activate"
    
    if $PYTHON_CMD restore.py; then
        echo -e "${GREEN}Database restored successfully${NC}"
    else
        RESTORE_EXIT_CODE=$?
        echo -e "${YELLOW}Database restore failed (exit code: $RESTORE_EXIT_CODE)${NC}"
        echo -e "${GRAY}   You may need to manually restore: cd backend/mongo-backup && $PYTHON_CMD restore.py${NC}"
    fi
    
    deactivate
else
    echo -e "${YELLOW}Skipping restore (backup failed)${NC}"
fi

cd "$REPO_ROOT" || exit 1

# ============================================
# 5. Secret Scanning (optional - warns if installed)
# ============================================
print_header "5/5: Secret Scanning"

if command -v gitleaks &> /dev/null; then
    echo -e "${YELLOW}Scanning for secrets...${NC}"
    if gitleaks detect --source . --no-git > /dev/null 2>&1; then
        print_success "No secrets detected"
    else
        print_error "Secrets detected! This would fail security scan in CI!"
        gitleaks detect --source . --no-git
        FAILURE_COUNT=$((FAILURE_COUNT + 1))
    fi
else
    echo -e "${YELLOW}[WARN] Gitleaks not installed - skipping secret scan${NC}"
    echo -e "${GRAY}   Install: https://github.com/gitleaks/gitleaks#installing${NC}"
fi

# ============================================
# Summary
# ============================================
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))
echo ""
print_header "Summary"
echo -e "${GRAY}Duration: ${DURATION}s${NC}"
echo ""

if [ $FAILURE_COUNT -eq 0 ]; then
    echo -e "${GREEN}[SUCCESS] All checks passed! Push proceeding...${NC}"
    echo ""
    exit 0
else
    echo -e "${RED}[FAILED] $FAILURE_COUNT check(s) failed!${NC}"
    echo ""
    echo -e "${YELLOW}Fix the issues above, or use:${NC}"
    echo -e "${YELLOW}  git push --no-verify${NC}"
    echo -e "${GRAY}to skip these checks (not recommended)${NC}"
    echo ""
    exit 1
fi
