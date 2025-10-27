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

# ============================================
# 1. Frontend Build (CRITICAL - must pass)
# ============================================
print_header "1/3: Frontend Build"
cd "$REPO_ROOT/frontend"

echo -e "${YELLOW}Building frontend...${NC}"
echo ""

# Run build and show output
bun run build
BUILD_EXIT_CODE=$?

echo ""
if [ $BUILD_EXIT_CODE -eq 0 ]; then
    print_success "Frontend build passed"
else
    print_error "Frontend build failed (exit code: $BUILD_EXIT_CODE)"
    FAILURE_COUNT=$((FAILURE_COUNT + 1))
fi

cd "$REPO_ROOT"

# ============================================
# 2. Backend Unit Tests & Coverage (70% minimum)
# ============================================
print_header "2/3: Backend Unit Tests & Coverage"

SERVICES=(
    "auth" 
    "projects" 
    "tasks" 
    "users" 
    "comments" 
    "project_utils_service" 
    "reports-service" 
    "subtasks" 
    "timesheet"
    "team-summary-service"
    # "recurring_tasks" Temporary Skip
    "notification/tasks_email"
    "notification/tasks_inapp"
    "notification/comments_email"
    "notification/comments_inapp"
    "notification/notification_settings"
    "notification/daily_digest"
    "notification/notification_center"
)
TESTS_PASSED=()
TESTS_FAILED=()
TESTS_SKIPPED=()

for service in "${SERVICES[@]}"; do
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
        
        # Install dependencies quietly (suppress all output)
        pip install -q -r requirements.txt > /dev/null 2>&1
        pip install -q pytest pytest-cov > /dev/null 2>&1
        
        # Run tests with coverage
        if pytest -v --tb=short --cov=. --cov-report=term-missing --cov-fail-under=70 > /dev/null 2>&1; then
            echo -e "${GREEN}    [PASS] $service passed (>=70% coverage)${NC}"
            TESTS_PASSED+=("$service")
        else
            echo -e "${RED}    [FAIL] $service failed (tests or coverage < 70%)${NC}"
            # Show detailed output on failure
            pytest -v --tb=short --cov=. --cov-report=term-missing --cov-fail-under=70
            TESTS_FAILED+=("$service")
            FAILURE_COUNT=$((FAILURE_COUNT + 1))
        fi
    else
        TESTS_SKIPPED+=("$service")
    fi
    
    cd "$REPO_ROOT"
done

echo ""
echo -e "${CYAN}  Results: ${#TESTS_PASSED[@]} passed, ${#TESTS_FAILED[@]} failed, ${#TESTS_SKIPPED[@]} skipped${NC}"

if [ ${#TESTS_PASSED[@]} -gt 0 ]; then
    echo -e "${GREEN}  [PASS] Passed: ${TESTS_PASSED[*]}${NC}"
fi
if [ ${#TESTS_FAILED[@]} -gt 0 ]; then
    echo -e "${RED}  [FAIL] Failed: ${TESTS_FAILED[*]}${NC}"
fi
if [ ${#TESTS_SKIPPED[@]} -gt 0 ]; then
    echo -e "${YELLOW}  [SKIP] No tests: ${TESTS_SKIPPED[*]}${NC}"
fi

# ============================================
# 3. Secret Scanning (CRITICAL - blocks CI)
# ============================================
print_header "3/3: Secret Scanning"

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
