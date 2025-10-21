# Dependabot Setup Guide

## Overview

Dependabot automatically creates pull requests to update dependencies when new versions are available. This keeps your project secure and up-to-date.

**Project Context:**

- Frontend: React + Vite with Bun package manager
- Backend: Flask apps running in Docker containers
- Multiple microservices in `/backend` directory

---

## What You'll Get

- ✅ Automatic dependency update PRs (weekly schedule)
- ✅ Separate PRs for frontend npm packages, backend Python packages, Docker images, and GitHub Actions
- ✅ Organized with labels and reviewers
- ✅ Grouped by service to avoid overwhelming number of PRs

---

## Implementation Steps

### Step 1: Create Dependabot Configuration

Create the file `.github/dependabot.yml` in your repository root:

```yaml
version: 2
updates:
  # Frontend - React + Vite with Bun
  - package-ecosystem: "npm"
    directory: "/frontend"
    schedule:
      interval: "weekly"
      day: "monday"
      time: "09:00"
    open-pull-requests-limit: 5
    reviewers:
      - "shareeep"  # Replace with your GitHub username or team
    labels:
      - "dependencies"
      - "frontend"
      - "react"
    commit-message:
      prefix: "chore(deps)"
      include: "scope"
    groups:
      # Group React-related packages together
      react:
        patterns:
          - "react"
          - "react-*"
          - "@types/react*"
      # Group Vite and build tools
      build-tools:
        patterns:
          - "vite"
          - "vite-*"
          - "@vitejs/*"
          - "rollup"
          - "esbuild"
      # Group testing tools
      testing:
        patterns:
          - "@playwright/*"
          - "playwright"
          - "vitest"
          - "@testing-library/*"

  # Backend Python Services - Flask Apps
  - package-ecosystem: "pip"
    directory: "/backend/auth"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 3
    reviewers:
      - "shareeep"
    labels:
      - "dependencies"
      - "backend"
      - "auth-service"
    commit-message:
      prefix: "chore(deps-auth)"

  - package-ecosystem: "pip"
    directory: "/backend/projects"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"
      - "projects-service"
    commit-message:
      prefix: "chore(deps-projects)"

  - package-ecosystem: "pip"
    directory: "/backend/tasks"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"
      - "tasks-service"
    commit-message:
      prefix: "chore(deps-tasks)"

  - package-ecosystem: "pip"
    directory: "/backend/users"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"
      - "users-service"
    commit-message:
      prefix: "chore(deps-users)"

  - package-ecosystem: "pip"
    directory: "/backend/comments"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"
      - "comments-service"
    commit-message:
      prefix: "chore(deps-comments)"

  - package-ecosystem: "pip"
    directory: "/backend/subtasks"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"
      - "subtasks-service"
    commit-message:
      prefix: "chore(deps-subtasks)"

  - package-ecosystem: "pip"
    directory: "/backend/timesheet"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"
      - "timesheet-service"
    commit-message:
      prefix: "chore(deps-timesheet)"

  - package-ecosystem: "pip"
    directory: "/backend/reports-service"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"
      - "reports-service"
    commit-message:
      prefix: "chore(deps-reports)"

  - package-ecosystem: "pip"
    directory: "/backend/project_utils_service"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"
      - "utils-service"
    commit-message:
      prefix: "chore(deps-utils)"

  # Docker - Base Images in Dockerfiles
  - package-ecosystem: "docker"
    directory: "/backend/auth"
    schedule:
      interval: "weekly"
      day: "tuesday"
    labels:
      - "dependencies"
      - "docker"
      - "auth-service"

  - package-ecosystem: "docker"
    directory: "/backend/projects"
    schedule:
      interval: "weekly"
      day: "tuesday"
    labels:
      - "dependencies"
      - "docker"
      - "projects-service"

  - package-ecosystem: "docker"
    directory: "/backend/tasks"
    schedule:
      interval: "weekly"
      day: "tuesday"
    labels:
      - "dependencies"
      - "docker"

  - package-ecosystem: "docker"
    directory: "/backend/users"
    schedule:
      interval: "weekly"
      day: "tuesday"
    labels:
      - "dependencies"
      - "docker"

  - package-ecosystem: "docker"
    directory: "/backend/comments"
    schedule:
      interval: "weekly"
      day: "tuesday"
    labels:
      - "dependencies"
      - "docker"

  - package-ecosystem: "docker"
    directory: "/backend/subtasks"
    schedule:
      interval: "weekly"
      day: "tuesday"
    labels:
      - "dependencies"
      - "docker"

  - package-ecosystem: "docker"
    directory: "/backend/timesheet"
    schedule:
      interval: "weekly"
      day: "tuesday"
    labels:
      - "dependencies"
      - "docker"

  - package-ecosystem: "docker"
    directory: "/backend/reports-service"
    schedule:
      interval: "weekly"
      day: "tuesday"
    labels:
      - "dependencies"
      - "docker"

  - package-ecosystem: "docker"
    directory: "/backend/project_utils_service"
    schedule:
      interval: "weekly"
      day: "tuesday"
    labels:
      - "dependencies"
      - "docker"

  # GitHub Actions Workflows
  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
      day: "wednesday"
    labels:
      - "dependencies"
      - "github-actions"
      - "ci-cd"
    commit-message:
      prefix: "chore(ci)"
```

### Step 2: Commit and Push

```powershell
git add .github/dependabot.yml
git commit -m "chore(ci): add Dependabot configuration"
git push
```

### Step 3: Verify Setup

1. Go to your GitHub repository
2. Navigate to **Insights** → **Dependency graph** → **Dependabot**
3. You should see your configuration listed
4. Click **"Last checked X minutes ago"** or **"Check for updates"** to trigger immediately

### Step 4: Wait for PRs

Within 1-2 hours, Dependabot will:

- Scan all your dependencies
- Create PRs for outdated packages
- Group them according to your configuration

---

## Understanding the Configuration

### Schedule Strategy

- **Monday**: Python packages (backend services)
- **Tuesday**: Docker base images
- **Wednesday**: GitHub Actions
- **Frequency**: Weekly (not too aggressive, not too slow)

### Grouping Strategy

Frontend packages are grouped to reduce PR noise:

- **React group**: All React-related packages update together
- **Build tools**: Vite, Rollup, ESBuild together
- **Testing**: Playwright and testing libraries together

### PR Limits

- Frontend: Max 5 PRs (because of grouping, usually 3-4)
- Backend services: Max 3 PRs each
- This prevents overwhelming your PR queue

---

## Managing Dependabot PRs

### Reviewing PRs

1. **Check the changelog**: Dependabot includes release notes
2. **Review compatibility**: Check for breaking changes
3. **Test locally**: Pull the branch and test

```powershell
# Pull Dependabot branch
git fetch origin
git checkout dependabot/npm_and_yarn/frontend/react-19.0.0

# Test frontend
cd frontend
bun install
bun run dev
bun run build
bunx playwright test

# Test backend (if Python deps changed)
cd ../backend/auth
docker-compose up --build
```

4. **Merge if green**: If CI passes and tests work, merge!

### Auto-merge (Optional)

For low-risk updates (patch versions), you can enable auto-merge:

```powershell
# Enable auto-merge for patch updates
gh pr merge <PR-NUMBER> --auto --squash
```

Or use GitHub UI: Enable auto-merge on PR page

### Bulk Actions

Close multiple Dependabot PRs at once if needed:

```powershell
# List Dependabot PRs
gh pr list --author "app/dependabot"

# Close specific PR
gh pr close <PR-NUMBER> --comment "Will update manually later"
```

---

## Customization Options

### Change Update Frequency

Monthly instead of weekly:

```yaml
schedule:
  interval: "monthly"
  day: "first-monday"
```

### Add More Reviewers

```yaml
reviewers:
  - "shareeep"
  - "teammate1"
  - "teammate2"
assignees:
  - "shareeep"
```

### Ignore Specific Dependencies

```yaml
- package-ecosystem: "npm"
  directory: "/frontend"
  ignore:
    - dependency-name: "react"
      versions: ["19.x"]  # Stay on 18.x for now
    - dependency-name: "typescript"
      update-types: ["version-update:semver-major"]  # Only minor/patch
```

### Version Strategy

```yaml
versioning-strategy: "increase"  # Always increase version, never downgrade
```

---

## Troubleshooting

### No PRs Created

**Check:**

1. Configuration syntax: Use YAML validator
2. Directory paths: Must start with `/`
3. Files exist: `requirements.txt` must exist in specified directories
4. GitHub permissions: Dependabot needs write access

### Too Many PRs

**Solutions:**

1. Increase grouping
2. Reduce `open-pull-requests-limit`
3. Change to monthly schedule
4. Add ignore rules for stable dependencies

### PRs Failing CI

**Common issues:**

1. Breaking changes in updates
2. Incompatible version combinations
3. Test failures

**Fix:**

- Review changelog for breaking changes
- Test locally before merging
- Pin problematic dependencies temporarily

### Merge Conflicts

Dependabot will automatically rebase if:

- You enable "Allow auto-merge"
- Base branch is updated

Manual rebase:

```powershell
# Rebase Dependabot branch
git fetch origin
git checkout dependabot/...
git rebase origin/main
git push --force-with-lease
```

---

## Best Practices

### 1. Review Regularly

Set aside time weekly to review Dependabot PRs:

- Monday morning: Review Python updates
- Tuesday: Review Docker updates
- Wednesday: Review GitHub Actions updates

### 2. Test Critical Updates

Always test locally:

- Major version updates
- Framework updates (React, Flask)
- Security updates

### 3. Keep Dependencies Current

Don't let PRs pile up:

- Merge small updates quickly
- Test and merge within a week
- Close outdated PRs

### 4. Monitor Security Alerts

Dependabot also creates security alerts:

- Check **Security** tab regularly
- Prioritize security updates
- Merge security PRs ASAP

### 5. Document Breaking Changes

When merging major updates:

- Update CHANGELOG.md
- Notify team in PR description
- Update documentation if APIs changed

---

## Success Metrics

After setup, you should see:

- ✅ Weekly Dependabot PRs on schedule
- ✅ Dependencies stay within 1-2 versions of latest
- ✅ Security vulnerabilities addressed quickly
- ✅ Reduced manual dependency management time

---

## Next Steps

After Dependabot is working:

1. **Enable Security Alerts**
   - Go to Settings → Security & analysis
   - Enable Dependabot security updates

2. **Configure Auto-merge**
   - For patch updates
   - For dev dependencies

3. **Set Up Branch Protection**
   - Require CI to pass before merge
   - Require reviews for major updates

---

## Quick Reference

```powershell
# Check Dependabot status
gh api repos/:owner/:repo/dependabot/secrets

# List Dependabot PRs
gh pr list --author "app/dependabot"

# Merge all passing Dependabot PRs
gh pr list --author "app/dependabot" --json number,statusCheckRollup --jq '.[] | select(.statusCheckRollup[0].conclusion == "success") | .number' | xargs -I {} gh pr merge {} --squash --auto

# Close all Dependabot PRs
gh pr list --author "app/dependabot" --json number --jq '.[].number' | xargs -I {} gh pr close {}
```

---

**Status:** Ready to implement ✅

**Time to complete:** 10 minutes

**Difficulty:** Easy 🟢
