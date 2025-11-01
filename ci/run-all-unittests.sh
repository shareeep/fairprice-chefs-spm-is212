#!/usr/bin/env bash
# Run all backend unit tests locally with coverage reporting
#
# This script:
# 1. Runs unit tests for all backend services
# 2. Collects coverage data for each service
# 3. Displays a summary table with coverage percentages
# 4. No database backup/restore needed (unit tests use mocks)
#
# Usage:
#   ./run-all-unittests.sh

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
GRAY='\033[0;90m'
NC='\033[0m' # No Color

echo -e "\n${CYAN}============================================${NC}"
echo -e "${CYAN}Backend Unit Tests - Local Runner${NC}"
echo -e "${CYAN}============================================${NC}\n"

START_TIME=$(date +%s)

# Get script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
BACKEND_DIR="$ROOT_DIR/backend"

# Define all services with unit tests
declare -a SERVICES=(
    "comments"
    "subtasks"
    "users"
    "recurring_tasks"
    "notification/comments_email"
    "notification/comments_inapp"
    "notification/daily_digest"
    "notification/notification_center"
    "notification/notification_settings"
    "notification/tasks_email"
    "notification/tasks_inapp"
)

# Results tracking
declare -a RESULTS_SERVICE=()
declare -a RESULTS_STATUS=()
declare -a RESULTS_COVERAGE=()
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Function to run tests for a service
test_service() {
    local SERVICE_NAME=$1
    local SERVICE_PATH=$2
    local TEST_FILE=$3
    local DEPS_PATH=$4
    
    local FULL_PATH="$BACKEND_DIR/$SERVICE_PATH"
    
    if [ ! -d "$FULL_PATH" ]; then
        RESULTS_SERVICE+=("$SERVICE_NAME")
        RESULTS_STATUS+=("SKIP")
        RESULTS_COVERAGE+=("N/A")
        return
    fi
    
    cd "$FULL_PATH"
    
    # Check if tests exist
    local HAS_TESTS=false
    if [ -n "$TEST_FILE" ]; then
        [ -f "$TEST_FILE" ] && HAS_TESTS=true
    else
        if [ -d "tests" ]; then
            [ "$(find tests -name 'test_*.py' -type f | wc -l)" -gt 0 ] && HAS_TESTS=true
        fi
        if [ "$HAS_TESTS" = false ]; then
            [ "$(find . -maxdepth 1 -name 'test_*.py' -type f | wc -l)" -gt 0 ] && HAS_TESTS=true
        fi
    fi
    
    if [ "$HAS_TESTS" = false ]; then
        RESULTS_SERVICE+=("$SERVICE_NAME")
        RESULTS_STATUS+=("SKIP")
        RESULTS_COVERAGE+=("N/A")
        return
    fi
    
    echo -e "${YELLOW}Testing $SERVICE_NAME...${NC}"
    
    # Create/activate virtual environment
    local VENV_PATH=".venv_test"
    
    if [ ! -d "$VENV_PATH" ]; then
        echo -e "  ${GRAY}> Creating virtual environment...${NC}"
        python3 -m venv "$VENV_PATH" > /dev/null 2>&1
    fi
    
    # Activate virtual environment
    source "$VENV_PATH/bin/activate"
    
    # Install dependencies
    echo -e "  ${GRAY}> Installing dependencies...${NC}"
    
    # Install service dependencies if requirements.txt exists
    if [ -f "requirements.txt" ]; then
        pip install -q -r requirements.txt 2>&1 | grep -v "already satisfied" || true
    elif [ -n "$DEPS_PATH" ]; then
        # For shared tests, install deps from service directory
        local DEPS_FILE="$BACKEND_DIR/$DEPS_PATH/requirements.txt"
        if [ -f "$DEPS_FILE" ]; then
            pip install -q -r "$DEPS_FILE" 2>&1 | grep -v "already satisfied" || true
        fi
    fi
    
    # Always install test dependencies
    pip install -q pytest pytest-cov 2>&1 | grep -v "already satisfied" || true
    
    # Run tests with coverage
    echo -e "  ${GRAY}> Running tests...${NC}"
    
    local OUTPUT
    local TEST_EXIT_CODE
    
    # For recurring_tasks, only run unit tests (exclude integration tests)
    if [ "$SERVICE_NAME" = "recurring_tasks" ]; then
        OUTPUT=$(pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html --ignore=test_recurring_tasks.py test_recurring_service_unit.py 2>&1) || TEST_EXIT_CODE=$?
    elif [ -n "$TEST_FILE" ]; then
        OUTPUT=$(pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html "$TEST_FILE" 2>&1) || TEST_EXIT_CODE=$?
    else
        OUTPUT=$(pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html 2>&1) || TEST_EXIT_CODE=$?
    fi
    
    TEST_EXIT_CODE=${TEST_EXIT_CODE:-0}
    
    # Parse coverage from output
    local COVERAGE_PERCENT="N/A"
    if echo "$OUTPUT" | grep -q "TOTAL"; then
        COVERAGE_PERCENT=$(echo "$OUTPUT" | grep "TOTAL" | awk '{print $NF}')
    fi
    
    # Deactivate virtual environment
    deactivate
    
    if [ $TEST_EXIT_CODE -eq 0 ]; then
        echo -e "  ${GREEN}[PASS] $SERVICE_NAME - Coverage: $COVERAGE_PERCENT${NC}"
        RESULTS_SERVICE+=("$SERVICE_NAME")
        RESULTS_STATUS+=("PASS")
        RESULTS_COVERAGE+=("$COVERAGE_PERCENT")
    else
        echo -e "  ${RED}[FAIL] $SERVICE_NAME (exit code: $TEST_EXIT_CODE)${NC}"
        echo "$OUTPUT" | tail -15 | sed 's/^/    /'
        RESULTS_SERVICE+=("$SERVICE_NAME")
        RESULTS_STATUS+=("FAIL")
        RESULTS_COVERAGE+=("$COVERAGE_PERCENT")
    fi
}

# Run tests for all services
echo -e "${CYAN}Running unit tests for all services...${NC}\n"

for SERVICE in "${SERVICES[@]}"; do
    test_service "$SERVICE" "$SERVICE"
    ((TOTAL_TESTS++))
    
    # Get the last added status (array length - 1)
    LAST_INDEX=$((${#RESULTS_STATUS[@]} - 1))
    if [ "${RESULTS_STATUS[$LAST_INDEX]}" = "PASS" ]; then
        ((PASSED_TESTS++))
    elif [ "${RESULTS_STATUS[$LAST_INDEX]}" = "FAIL" ]; then
        ((FAILED_TESTS++))
    fi
    
    echo ""
done

# Run tests for shared services (in backend/tests/)
echo -e "${CYAN}Testing shared services...${NC}\n"

SHARED_TEST_PATH="$BACKEND_DIR/tests"
if [ -d "$SHARED_TEST_PATH" ]; then
    cd "$SHARED_TEST_PATH"
    
    echo -e "${YELLOW}Testing shared services (all together)...${NC}"
    
    # Create/activate virtual environment
    VENV_PATH=".venv_test"
    if [ ! -d "$VENV_PATH" ]; then
        echo -e "  ${GRAY}> Creating virtual environment...${NC}"
        python3 -m venv "$VENV_PATH" > /dev/null 2>&1
    fi
    
    source "$VENV_PATH/bin/activate"
    
    # Install dependencies from all three services
    echo -e "  ${GRAY}> Installing dependencies...${NC}"
    
    for SERVICE_DEPS in "reports-service" "timesheet" "team-summary-service"; do
        DEPS_FILE="$BACKEND_DIR/$SERVICE_DEPS/requirements.txt"
        if [ -f "$DEPS_FILE" ]; then
            pip install -q -r "$DEPS_FILE" 2>&1 | grep -v "already satisfied" || true
        fi
    done
    
    pip install -q pytest pytest-cov 2>&1 | grep -v "already satisfied" || true
    
    # Run all tests together
    echo -e "  ${GRAY}> Running tests...${NC}"
    
    OUTPUT=$(pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html 2>&1) || TEST_EXIT_CODE=$?
    TEST_EXIT_CODE=${TEST_EXIT_CODE:-0}
    
    # Parse coverage
    COVERAGE_PERCENT="N/A"
    if echo "$OUTPUT" | grep -q "TOTAL"; then
        COVERAGE_PERCENT=$(echo "$OUTPUT" | grep "TOTAL" | awk '{print $NF}')
    fi
    
    deactivate
    
    if [ $TEST_EXIT_CODE -eq 0 ]; then
        echo -e "  ${GREEN}[PASS] shared services (combined) - Coverage: $COVERAGE_PERCENT${NC}"
        
        # Add individual entries for summary table
        for SHARED_NAME in "reports-service" "timesheet-service" "team-summary-service"; do
            RESULTS_SERVICE+=("$SHARED_NAME")
            RESULTS_STATUS+=("PASS")
            RESULTS_COVERAGE+=("$COVERAGE_PERCENT")
            ((TOTAL_TESTS++))
            ((PASSED_TESTS++))
        done
    else
        echo -e "  ${RED}[FAIL] shared services (exit code: $TEST_EXIT_CODE)${NC}"
        echo "$OUTPUT" | tail -15 | sed 's/^/    /'
        
        for SHARED_NAME in "reports-service" "timesheet-service" "team-summary-service"; do
            RESULTS_SERVICE+=("$SHARED_NAME")
            RESULTS_STATUS+=("FAIL")
            RESULTS_COVERAGE+=("$COVERAGE_PERCENT")
            ((TOTAL_TESTS++))
            ((FAILED_TESTS++))
        done
    fi
    
    echo ""
fi

# Calculate duration
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

# Display summary table
echo -e "\n${CYAN}============================================${NC}"
echo -e "${CYAN}Test Results Summary${NC}"
echo -e "${CYAN}============================================${NC}\n"

SKIPPED_TESTS=$((TOTAL_TESTS - PASSED_TESTS - FAILED_TESTS))
echo -e "${GRAY}Duration: ${DURATION}s${NC}"
echo -e "${GRAY}Total Services: $TOTAL_TESTS | Passed: $PASSED_TESTS | Failed: $FAILED_TESTS | Skipped: $SKIPPED_TESTS${NC}\n"

# Print table header
printf "%-35s %-10s %-10s\n" "Service" "Status" "Coverage"
printf "%s\n" "-------------------------------------------------------"

# Print results sorted by service name
for i in "${!RESULTS_SERVICE[@]}"; do
    echo "$i|${RESULTS_SERVICE[$i]}|${RESULTS_STATUS[$i]}|${RESULTS_COVERAGE[$i]}"
done | sort -t'|' -k2 | while IFS='|' read -r idx service status coverage; do
    case $status in
        PASS)
            printf "${GREEN}%-35s %-10s %-10s${NC}\n" "$service" "$status" "$coverage"
            ;;
        FAIL|ERROR)
            printf "${RED}%-35s %-10s %-10s${NC}\n" "$service" "$status" "$coverage"
            ;;
        SKIP)
            printf "${YELLOW}%-35s %-10s %-10s${NC}\n" "$service" "$status" "$coverage"
            ;;
        *)
            printf "${GRAY}%-35s %-10s %-10s${NC}\n" "$service" "$status" "$coverage"
            ;;
    esac
done

echo ""

# Coverage summary (services that passed)
echo -e "\n${CYAN}Coverage Summary:${NC}"
printf "%s\n" "-------------------------------------------------------"

# Sort by coverage percentage (descending)
for i in "${!RESULTS_SERVICE[@]}"; do
    if [ "${RESULTS_STATUS[$i]}" = "PASS" ] && [ "${RESULTS_COVERAGE[$i]}" != "N/A" ]; then
        COVERAGE_NUM=$(echo "${RESULTS_COVERAGE[$i]}" | sed 's/%//')
        echo "$COVERAGE_NUM|${RESULTS_SERVICE[$i]}|${RESULTS_COVERAGE[$i]}"
    fi
done | sort -t'|' -k1 -rn | while IFS='|' read -r cov_num service coverage; do
    if [ "$cov_num" -ge 80 ]; then
        printf "${GREEN}%-35s %10s${NC}\n" "$service" "$coverage"
    elif [ "$cov_num" -ge 70 ]; then
        printf "${YELLOW}%-35s %10s${NC}\n" "$service" "$coverage"
    else
        printf "${RED}%-35s %10s${NC}\n" "$service" "$coverage"
    fi
done

echo -e "\n${CYAN}============================================${NC}"

# Exit with appropriate code
if [ $FAILED_TESTS -gt 0 ]; then
    echo -e "${RED}[FAILED] $FAILED_TESTS service(s) failed tests${NC}"
    echo -e "${CYAN}============================================${NC}\n"
    exit 1
else
    echo -e "${GREEN}[SUCCESS] All tests passed!${NC}"
    echo -e "${CYAN}============================================${NC}\n"
    exit 0
fi
