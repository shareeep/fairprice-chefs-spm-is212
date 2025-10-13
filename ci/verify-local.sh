#!/bin/bash
# Local verification script - Run before pushing to catch issues early
# Usage: ./verify-local.sh [frontend|backend|all]

set -e  # Exit on first error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Emojis for better UX
CHECK="✅"
CROSS="❌"
WARN="⚠️"
ROCKET="🚀"

print_section() {
    echo -e "\n${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}  $1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
}

print_success() {
    echo -e "${GREEN}${CHECK} $1${NC}"
}

print_error() {
    echo -e "${RED}${CROSS} $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}${WARN} $1${NC}"
}

# Track failures
FAILURES=0

# Determine what to test
TARGET=${1:-all}

#######################################
# Frontend Tests
#######################################
run_frontend_tests() {
    print_section "Frontend Checks"
    
    cd ../frontend
    
    # 1. Lint
    echo "Running ESLint..."
    if bun run lint; then
        print_success "ESLint passed"
    else
        print_error "ESLint failed"
        FAILURES=$((FAILURES + 1))
    fi
    
    # 2. TypeScript type checking
    echo -e "\nRunning TypeScript type check..."
    if bun run build --mode development 2>&1 | grep -q "built in"; then
        print_success "TypeScript check passed"
    else
        print_error "TypeScript check failed"
        FAILURES=$((FAILURES + 1))
    fi
    
    # 3. Build
    echo -e "\nRunning production build..."
    if bun run build; then
        print_success "Build passed"
    else
        print_error "Build failed"
        FAILURES=$((FAILURES + 1))
    fi
    
    cd ..
}

#######################################
# Backend Tests
#######################################
run_backend_tests() {
    print_section "Backend Checks"
    
    # Services to check
    SERVICES=("projects" "tasks" "auth" "users")
    
    for service in "${SERVICES[@]}"; do
        SERVICE_PATH="../backend/$service"
        
        if [ ! -d "$SERVICE_PATH" ]; then
            print_warning "Skipping $service (not found)"
            continue
        fi
        
        echo -e "\n${YELLOW}Checking service: $service${NC}"
        cd "$SERVICE_PATH"
        
        # Check if requirements.txt exists
        if [ ! -f "requirements.txt" ]; then
            print_warning "No requirements.txt found for $service, skipping..."
            cd ../..
            continue
        fi
        
        # 1. Install dependencies (silent)
        echo "  Installing dependencies..."
        if pip install -q -r requirements.txt > /dev/null 2>&1; then
            print_success "Dependencies installed"
        else
            print_warning "Could not install dependencies for $service"
        fi
        
        # 2. Ruff (if available)
        if command -v ruff &> /dev/null; then
            echo "  Running Ruff linter..."
            if ruff check . 2>&1 | grep -q "All checks passed"; then
                print_success "Ruff passed for $service"
            else
                # Ruff might return errors but we want to see them
                if ruff check .; then
                    print_success "Ruff passed for $service"
                else
                    print_error "Ruff failed for $service"
                    FAILURES=$((FAILURES + 1))
                fi
            fi
        else
            print_warning "Ruff not installed (run: pip install ruff)"
        fi
        
        # 3. Black (if available)
        if command -v black &> /dev/null; then
            echo "  Running Black formatter check..."
            if black --check . 2>&1; then
                print_success "Black passed for $service"
            else
                print_error "Black failed for $service (run: black . to fix)"
                FAILURES=$((FAILURES + 1))
            fi
        else
            print_warning "Black not installed (run: pip install black)"
        fi
        
        # 4. Pytest (if tests exist)
        if [ -d "tests" ] || ls test_*.py &> /dev/null; then
            echo "  Running pytest..."
            if pytest -v --tb=short; then
                print_success "Tests passed for $service"
            else
                print_error "Tests failed for $service"
                FAILURES=$((FAILURES + 1))
            fi
        else
            print_warning "No tests found for $service"
        fi
        
        cd ../..
    done
}

#######################################
# Quick security checks
#######################################
run_security_checks() {
    print_section "Quick Security Checks"
    
    # 1. Gitleaks (if available)
    if command -v gitleaks &> /dev/null; then
        echo "Running gitleaks secret scan..."
        if gitleaks detect --source .. --no-git; then
            print_success "No secrets detected"
        else
            print_error "Secrets detected! Review and remove them."
            FAILURES=$((FAILURES + 1))
        fi
    else
        print_warning "Gitleaks not installed. Run: brew install gitleaks (or see cipipeline.md)"
    fi
    
    # 2. Check for common issues
    echo -e "\nChecking for common issues..."
    
    if grep -r "password\s*=\s*['\"]" ../backend/ --include="*.py" 2>/dev/null; then
        print_warning "Found hardcoded passwords in backend"
        FAILURES=$((FAILURES + 1))
    else
        print_success "No obvious hardcoded passwords"
    fi
}

#######################################
# Main execution
#######################################
echo -e "${ROCKET} ${BLUE}FairPrice SPM - Local Verification${NC}"
echo "Target: $TARGET"

START_TIME=$(date +%s)

case $TARGET in
    frontend)
        run_frontend_tests
        ;;
    backend)
        run_backend_tests
        ;;
    security)
        run_security_checks
        ;;
    all)
        run_frontend_tests
        run_backend_tests
        run_security_checks
        ;;
    *)
        echo "Usage: $0 [frontend|backend|security|all]"
        exit 1
        ;;
esac

END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

#######################################
# Summary
#######################################
print_section "Summary"
echo "Duration: ${DURATION}s"

if [ $FAILURES -eq 0 ]; then
    echo -e "${GREEN}${CHECK} All checks passed! Ready to push. ${ROCKET}${NC}"
    exit 0
else
    echo -e "${RED}${CROSS} $FAILURES check(s) failed. Fix issues before pushing.${NC}"
    exit 1
fi
