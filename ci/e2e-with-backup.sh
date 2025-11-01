#!/bin/bash
#
# Run E2E tests with automatic database backup and restore
#
# Usage:
#   ./e2e-with-backup.sh                - Run all tests with backup and restore
#   ./e2e-with-backup.sh --test=path    - Run specific test with backup and restore
#

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
GRAY='\033[0;37m'
NC='\033[0m' # No Color

# Parse arguments
TEST_PATH=""

for arg in "$@"; do
    case $arg in
        --test=*)
            TEST_PATH="${arg#*=}"
            shift
            ;;
    esac
done

echo -e "\n${CYAN}============================================${NC}"
echo -e "${CYAN}E2E Test Runner with Database Protection${NC}"
echo -e "${CYAN}============================================${NC}\n"

# Get script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
BACKEND_DIR="$ROOT_DIR/backend"
MONGO_BACKUP_DIR="$BACKEND_DIR/mongo-backup"
FRONTEND_DIR="$ROOT_DIR/frontend"

# Step 1: Backup Database
echo -e "${YELLOW}📦 STEP 1: Backing up database...${NC}"
cd "$MONGO_BACKUP_DIR"

# Create/activate virtual environment for backup
BACKUP_VENV=".venv_backup"
if [ ! -d "$BACKUP_VENV" ]; then
    echo -e "${GRAY}   → Creating virtual environment for backup...${NC}"
    python3 -m venv "$BACKUP_VENV" > /dev/null 2>&1
    source "$BACKUP_VENV/bin/activate"
    echo -e "${GRAY}   → Installing backup dependencies...${NC}"
    pip install -q -r requirements.txt > /dev/null 2>&1
else
    source "$BACKUP_VENV/bin/activate"
fi

if ! python3 backup.py; then
    echo -e "${RED}❌ Backup failed!${NC}"
    deactivate
    exit 1
fi

deactivate
echo -e "\n${GREEN}✅ Database backed up successfully!${NC}\n"

# Step 2: Run Tests
echo -e "${YELLOW}🧪 STEP 2: Running E2E tests...${NC}"
cd "$FRONTEND_DIR"

TEST_EXIT_CODE=0

if [ -n "$TEST_PATH" ]; then
    echo -e "${GRAY}Running specific test: $TEST_PATH${NC}"
    bunx playwright test "$TEST_PATH" --project=chromium || TEST_EXIT_CODE=$?
else
    echo -e "${GRAY}Running all tests${NC}"
    bunx playwright test --project=chromium || TEST_EXIT_CODE=$?
fi

if [ $TEST_EXIT_CODE -eq 0 ]; then
    echo -e "\n${GREEN}✅ All tests passed!${NC}\n"
else
    echo -e "\n${RED}⚠️  Some tests failed (exit code: $TEST_EXIT_CODE)${NC}\n"
fi

# Step 3: Always Restore Database
echo -e "${YELLOW}🔄 STEP 3: Restoring database from backup...${NC}"
cd "$MONGO_BACKUP_DIR"

# Reuse the same virtual environment
source "$BACKUP_VENV/bin/activate"

if python3 restore.py; then
    echo -e "\n${GREEN}✅ Database restored successfully!${NC}\n"
else
    echo -e "\n${RED}❌ Database restore failed!${NC}\n"
fi

deactivate

if [ $TEST_EXIT_CODE -ne 0 ]; then
    exit $TEST_EXIT_CODE
fi

echo -e "${CYAN}============================================${NC}"
echo -e "${CYAN}Test run completed!${NC}"
echo -e "${CYAN}============================================${NC}\n"
