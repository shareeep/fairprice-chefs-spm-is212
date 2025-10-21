# Trivy Container Security Scanning Setup Guide

## Overview

Trivy scans Docker container images for vulnerabilities in OS packages and application dependencies. This helps identify security issues in your containerized Flask microservices before deployment.

**Project Context:**
- Backend: Flask microservices in Docker containers
- Base images: Python 3.11 (typically)
- Services: auth, projects, tasks, users, comments, subtasks, timesheet, reports-service, project_utils_service

---

## What You'll Get

- ✅ Automated vulnerability scanning for Docker images
- ✅ On-demand scanning via GitHub Actions
- ✅ SARIF reports to GitHub Security tab
- ✅ JSON reports for detailed analysis
- ✅ Severity-based filtering (CRITICAL, HIGH, MEDIUM, LOW)
- ✅ Per-service vulnerability tracking

---

## What Trivy Scans

- **OS Packages**: Vulnerabilities in Ubuntu/Debian/Alpine packages
- **Python Packages**: CVEs in pip dependencies
- **Language Libraries**: Known vulnerabilities in installed packages
- **Configurations**: Misconfigurations in Dockerfiles
- **Secrets**: Accidentally committed secrets in images

---

## Implementation Steps

### Option 1: Standalone Workflow (Recommended for On-Demand)

Create `.github/workflows/trivy-scan.yml`:

```yaml
name: Container Security Scan (Trivy)

on:
  # Manual trigger - on demand
  workflow_dispatch:
    inputs:
      service:
        description: 'Service to scan (or "all" for all services)'
        required: true
        default: 'all'
        type: string
      severity:
        description: 'Minimum severity to report'
        required: false
        default: 'HIGH,CRITICAL'
        type: choice
        options:
          - 'CRITICAL'
          - 'HIGH,CRITICAL'
          - 'MEDIUM,HIGH,CRITICAL'
          - 'LOW,MEDIUM,HIGH,CRITICAL'
  
  # Optional: Run on Dockerfile changes
  pull_request:
    branches: [main, dev]
    paths:
      - 'backend/**/Dockerfile'
      - 'backend/**/requirements.txt'
      - '.github/workflows/trivy-scan.yml'
  
  # Optional: Weekly scan (Sunday at 2 AM)
  # schedule:
  #   - cron: '0 2 * * 0'

jobs:
  determine-services:
    name: Determine Services to Scan
    runs-on: ubuntu-latest
    outputs:
      services: ${{ steps.set-matrix.outputs.services }}
      severity: ${{ steps.set-severity.outputs.severity }}
    steps:
      - name: Set Service Matrix
        id: set-matrix
        run: |
          if [ "${{ github.event.inputs.service }}" = "all" ] || [ -z "${{ github.event.inputs.service }}" ]; then
            # Scan all services
            SERVICES='["auth","projects","tasks","users","comments","project_utils_service","reports-service","subtasks","timesheet"]'
          else
            # Scan single service
            SERVICES='["${{ github.event.inputs.service }}"]'
          fi
          echo "services=$SERVICES" >> $GITHUB_OUTPUT
          echo "Will scan services: $SERVICES"
      
      - name: Set Severity Level
        id: set-severity
        run: |
          SEVERITY="${{ github.event.inputs.severity }}"
          if [ -z "$SEVERITY" ]; then
            SEVERITY="HIGH,CRITICAL"
          fi
          echo "severity=$SEVERITY" >> $GITHUB_OUTPUT
          echo "Scanning for: $SEVERITY"

  trivy-scan:
    name: Trivy - ${{ matrix.service }}
    needs: determine-services
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        service: ${{ fromJson(needs.determine-services.outputs.services) }}
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      # Build Docker image
      - name: Build Docker Image
        working-directory: backend/${{ matrix.service }}
        run: |
          echo "🐳 Building Docker image for ${{ matrix.service }}..."
          docker build -t fairprice-${{ matrix.service }}:scan .
          
          echo "📦 Image built successfully:"
          docker images fairprice-${{ matrix.service }}:scan

      # Run Trivy scan with SARIF output (for GitHub Security)
      - name: Run Trivy Scan (SARIF)
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: 'fairprice-${{ matrix.service }}:scan'
          format: 'sarif'
          output: 'trivy-${{ matrix.service }}.sarif'
          severity: ${{ needs.determine-services.outputs.severity }}
          vuln-type: 'os,library'
          ignore-unfixed: false

      # Upload SARIF to GitHub Security tab
      - name: Upload SARIF to GitHub Security
        uses: github/codeql-action/upload-sarif@v3
        if: always()
        with:
          sarif_file: 'trivy-${{ matrix.service }}.sarif'
          category: 'trivy-${{ matrix.service }}'

      # Run Trivy scan with JSON output (for parsing)
      - name: Run Trivy Scan (JSON)
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: 'fairprice-${{ matrix.service }}:scan'
          format: 'json'
          output: 'trivy-${{ matrix.service }}.json'
          severity: ${{ needs.determine-services.outputs.severity }}
          vuln-type: 'os,library'

      # Run Trivy scan with table output (for human reading)
      - name: Run Trivy Scan (Table)
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: 'fairprice-${{ matrix.service }}:scan'
          format: 'table'
          severity: ${{ needs.determine-services.outputs.severity }}
          vuln-type: 'os,library'
          exit-code: '0'  # Don't fail on vulnerabilities (warning only initially)

      # Parse and summarize results
      - name: Parse Vulnerability Results
        if: always()
        run: |
          if [ -f trivy-${{ matrix.service }}.json ]; then
            echo "## 🔒 Trivy Scan - ${{ matrix.service }}" >> $GITHUB_STEP_SUMMARY
            echo "" >> $GITHUB_STEP_SUMMARY
            
            # Count vulnerabilities by severity
            CRITICAL=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="CRITICAL")] | length' trivy-${{ matrix.service }}.json)
            HIGH=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="HIGH")] | length' trivy-${{ matrix.service }}.json)
            MEDIUM=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="MEDIUM")] | length' trivy-${{ matrix.service }}.json)
            LOW=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="LOW")] | length' trivy-${{ matrix.service }}.json)
            
            # Display summary table
            echo "| Severity | Count |" >> $GITHUB_STEP_SUMMARY
            echo "|----------|-------|" >> $GITHUB_STEP_SUMMARY
            echo "| 🔴 Critical | $CRITICAL |" >> $GITHUB_STEP_SUMMARY
            echo "| 🟠 High | $HIGH |" >> $GITHUB_STEP_SUMMARY
            echo "| 🟡 Medium | $MEDIUM |" >> $GITHUB_STEP_SUMMARY
            echo "| 🟢 Low | $LOW |" >> $GITHUB_STEP_SUMMARY
            echo "" >> $GITHUB_STEP_SUMMARY
            
            # Status message
            TOTAL=$((CRITICAL + HIGH + MEDIUM + LOW))
            if [ "$TOTAL" -eq 0 ]; then
              echo "✅ **No vulnerabilities found!**" >> $GITHUB_STEP_SUMMARY
            else
              echo "⚠️ **Found $TOTAL total vulnerabilities**" >> $GITHUB_STEP_SUMMARY
              
              if [ "$CRITICAL" -gt 0 ]; then
                echo "" >> $GITHUB_STEP_SUMMARY
                echo "🚨 **Action Required:** $CRITICAL critical vulnerabilities need immediate attention" >> $GITHUB_STEP_SUMMARY
                echo "::warning::Found $CRITICAL critical vulnerabilities in ${{ matrix.service }}"
              fi
              
              # Show top vulnerabilities
              if [ "$CRITICAL" -gt 0 ] || [ "$HIGH" -gt 0 ]; then
                echo "" >> $GITHUB_STEP_SUMMARY
                echo "### Top Vulnerabilities:" >> $GITHUB_STEP_SUMMARY
                jq -r '.Results[]?.Vulnerabilities[]? | select(.Severity=="CRITICAL" or .Severity=="HIGH") | "- **\(.VulnerabilityID)** (\(.Severity)): \(.Title // .Description // "No description") in `\(.PkgName)`"' trivy-${{ matrix.service }}.json | head -10 >> $GITHUB_STEP_SUMMARY
              fi
            fi
            
            echo "" >> $GITHUB_STEP_SUMMARY
            echo "📊 [View detailed results in Security tab](../../security/code-scanning)" >> $GITHUB_STEP_SUMMARY
            echo "📁 [Download JSON report from artifacts](#artifacts)" >> $GITHUB_STEP_SUMMARY
          else
            echo "❌ No scan results found for ${{ matrix.service }}" >> $GITHUB_STEP_SUMMARY
          fi

      # Upload all report formats
      - name: Upload Trivy Reports
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: trivy-reports-${{ matrix.service }}
          path: |
            trivy-${{ matrix.service }}.sarif
            trivy-${{ matrix.service }}.json
          retention-days: 30

      # Optional: Fail build on critical vulnerabilities (enable when ready)
      - name: Check Critical Vulnerabilities (Optional)
        if: false  # Change to 'success()' to enable
        run: |
          CRITICAL=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="CRITICAL")] | length' trivy-${{ matrix.service }}.json)
          if [ "$CRITICAL" -gt 0 ]; then
            echo "::error::Build blocked: Found $CRITICAL critical vulnerabilities in ${{ matrix.service }}"
            exit 1
          fi

  summary:
    name: Scan Summary
    needs: [determine-services, trivy-scan]
    runs-on: ubuntu-latest
    if: always()
    steps:
      - name: Overall Summary
        run: |
          echo "# 🐳 Container Security Scan Complete" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "**Scan Status:** ${{ needs.trivy-scan.result }}" >> $GITHUB_STEP_SUMMARY
          echo "**Severity Filter:** ${{ needs.determine-services.outputs.severity }}" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "## Results Available In:" >> $GITHUB_STEP_SUMMARY
          echo "- 🔒 **Security Tab** → Code scanning alerts (SARIF)" >> $GITHUB_STEP_SUMMARY
          echo "- 📦 **Artifacts** → JSON reports for detailed analysis" >> $GITHUB_STEP_SUMMARY
          echo "- 📊 **Job Logs** → Table format for quick review" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "See individual service jobs above for detailed breakdowns." >> $GITHUB_STEP_SUMMARY
```

### Option 2: Add to Existing Security Workflow

Add to `.github/workflows/security-tests.yml`:

```yaml
  trivy-scan:
    name: Trivy Container Scan - ${{ matrix.service }}
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        service: [auth, projects, tasks, users, comments, project_utils_service, reports-service, subtasks, timesheet]
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Build Docker Image
        run: |
          cd backend/${{ matrix.service }}
          docker build -t fairprice-${{ matrix.service }}:test .

      - name: Run Trivy Scanner
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: 'fairprice-${{ matrix.service }}:test'
          format: 'sarif'
          output: 'trivy-results-${{ matrix.service }}.sarif'
          severity: 'CRITICAL,HIGH'

      - name: Upload to GitHub Security
        uses: github/codeql-action/upload-sarif@v3
        if: always()
        with:
          sarif_file: 'trivy-results-${{ matrix.service }}.sarif'
          category: 'trivy-${{ matrix.service }}'
```

Then update the `summary` job to include `trivy-scan` in the `needs` array.

---

## Testing Locally

### Install Trivy

**Windows (PowerShell):**
```powershell
# Using Chocolatey
choco install trivy

# Or download from GitHub releases
# https://github.com/aquasecurity/trivy/releases
```

**Verify installation:**
```powershell
trivy --version
```

### Scan Single Service

```powershell
cd backend/auth

# Build image
docker build -t fairprice-auth:test .

# Scan for HIGH and CRITICAL
trivy image fairprice-auth:test --severity HIGH,CRITICAL

# Scan all severities
trivy image fairprice-auth:test

# Generate JSON report
trivy image fairprice-auth:test --format json --output trivy-report.json

# Generate HTML report (if supported)
trivy image fairprice-auth:test --format template --template "@contrib/html.tpl" --output trivy-report.html
```

### Scan All Services

```powershell
# From project root
$services = @("auth", "projects", "tasks", "users", "comments", "subtasks", "timesheet", "reports-service", "project_utils_service")

foreach ($service in $services) {
    Write-Host "`n=== Scanning $service ===" -ForegroundColor Cyan
    Push-Location "backend/$service"
    
    # Build and scan
    docker build -t "fairprice-$service:test" . -q
    trivy image "fairprice-$service:test" --severity HIGH,CRITICAL --quiet
    
    Pop-Location
}
```

---

## Understanding Trivy Output

### Example Output

```
fairprice-auth:test (debian 11.6)

Total: 45 (HIGH: 12, CRITICAL: 3)

┌────────────────┬────────────────┬──────────┬────────┬───────────────────┬────────────────┐
│    Library     │  Vulnerability │ Severity │ Status │ Installed Version │ Fixed Version  │
├────────────────┼────────────────┼──────────┼────────┼───────────────────┼────────────────┤
│ openssl        │ CVE-2023-12345 │ CRITICAL │ fixed  │ 1.1.1n           │ 1.1.1q         │
│ python3.11     │ CVE-2023-54321 │ HIGH     │ fixed  │ 3.11.0           │ 3.11.2         │
│ flask          │ CVE-2023-98765 │ HIGH     │ fixed  │ 2.0.1            │ 2.3.0          │
└────────────────┴────────────────┴──────────┴────────┴───────────────────┴────────────────┘
```

**Fields:**
- **Library**: Affected package
- **Vulnerability**: CVE ID
- **Severity**: CRITICAL, HIGH, MEDIUM, LOW
- **Status**: fixed (patch available), unfixed (no patch yet)
- **Installed Version**: Current version in image
- **Fixed Version**: Version with fix

---

## Fixing Vulnerabilities

### 1. Update Base Image

**In Dockerfile:**
```dockerfile
# Before
FROM python:3.11

# After (use specific patch version)
FROM python:3.11.6-slim
```

### 2. Update Python Dependencies

**In requirements.txt:**
```txt
# Before
flask==2.0.1

# After
flask==2.3.0  # Updated to fixed version
```

Then rebuild:
```powershell
docker build -t fairprice-auth:test .
trivy image fairprice-auth:test --severity HIGH,CRITICAL
```

### 3. Update OS Packages

**In Dockerfile, add:**
```dockerfile
FROM python:3.11-slim

# Update OS packages
RUN apt-get update && \
    apt-get upgrade -y && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Rest of Dockerfile...
```

### 4. Use Distroless or Minimal Images

```dockerfile
# Multi-stage build with minimal final image
FROM python:3.11-slim as builder

WORKDIR /app
COPY requirements.txt .
RUN pip install --user -r requirements.txt

# Final minimal image
FROM python:3.11-slim

WORKDIR /app
COPY --from=builder /root/.local /root/.local
COPY . .

ENV PATH=/root/.local/bin:$PATH
CMD ["python", "app.py"]
```

### 5. Pin Specific Versions

**requirements.txt:**
```txt
# Instead of
flask>=2.0.0

# Use exact version
flask==2.3.2
werkzeug==2.3.6
```

---

## Running Scans On-Demand

### From GitHub UI

1. Go to **Actions** tab
2. Select **"Container Security Scan (Trivy)"**
3. Click **"Run workflow"**
4. Choose options:
   - **Service**: "all" or specific service name
   - **Severity**: CRITICAL, HIGH,CRITICAL, etc.
5. Click **"Run workflow"**
6. Wait for results (5-15 minutes)
7. View results in:
   - **Security** tab → Code scanning
   - **Actions** → Download artifacts
   - Job summary

### Using GitHub CLI

```powershell
# Scan all services
gh workflow run trivy-scan.yml -f service=all -f severity=HIGH,CRITICAL

# Scan single service
gh workflow run trivy-scan.yml -f service=auth -f severity=CRITICAL

# Check status
gh run list --workflow=trivy-scan.yml

# View details
gh run view --log
```

---

## Viewing Results

### In GitHub Security Tab

1. Go to repository → **Security**
2. Click **Code scanning** (left sidebar)
3. Filter by tool: **Trivy**
4. See all vulnerabilities grouped by:
   - Severity
   - Service
   - CVE ID
5. Click on any alert for:
   - Detailed description
   - Affected files
   - Remediation advice
   - Links to CVE database

### In Artifacts

1. Go to workflow run
2. Scroll to **Artifacts** section
3. Download `trivy-reports-<service>.zip`
4. Extract and open JSON file:

```powershell
# Parse JSON for specific info
$report = Get-Content trivy-auth.json | ConvertFrom-Json
$report.Results.Vulnerabilities | Where-Object { $_.Severity -eq "CRITICAL" }
```

---

## Configuration Options

### Ignore Unfixed Vulnerabilities

If you only want to see issues you can fix:

```yaml
- name: Run Trivy Scan
  uses: aquasecurity/trivy-action@master
  with:
    image-ref: 'fairprice-${{ matrix.service }}:scan'
    ignore-unfixed: true  # Only show vulnerabilities with fixes available
    severity: 'HIGH,CRITICAL'
```

### Custom Trivy Config

Create `.trivyignore` in project root to ignore specific CVEs:

```
# .trivyignore - Ignore specific vulnerabilities

# Known false positive
CVE-2023-12345

# Accepted risk (document why!)
CVE-2023-54321  # Low risk in our use case, will fix in Q2

# No fix available yet, monitoring
CVE-2023-98765
```

### Scan for Secrets

```yaml
- name: Scan for Secrets
  uses: aquasecurity/trivy-action@master
  with:
    image-ref: 'fairprice-${{ matrix.service }}:scan'
    scan-type: 'fs'
    scanners: 'secret'
```

### Scan for Misconfigurations

```yaml
- name: Scan Dockerfile Config
  uses: aquasecurity/trivy-action@master
  with:
    scan-type: 'config'
    scan-ref: 'backend/${{ matrix.service }}'
```

---

## Gradual Rollout Strategy

### Phase 1: Warning Only (Week 1-2)

```yaml
exit-code: '0'  # Don't fail builds
continue-on-error: true
```

- Run scans on all services
- Review and categorize issues
- Create remediation plan
- No build failures yet

### Phase 2: Block CRITICAL (Week 3-4)

```yaml
- name: Check Critical
  run: |
    CRITICAL=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="CRITICAL")] | length' trivy.json)
    if [ "$CRITICAL" -gt 0 ]; then
      exit 1
    fi
```

- Fix all CRITICAL issues
- Block new CRITICAL issues
- Continue monitoring HIGH/MEDIUM

### Phase 3: Block HIGH (Month 2)

```yaml
- name: Check High and Critical
  run: |
    HIGH_CRIT=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="CRITICAL" or .Severity=="HIGH")] | length' trivy.json)
    if [ "$HIGH_CRIT" -gt 0 ]; then
      exit 1
    fi
```

### Phase 4: Continuous Monitoring (Ongoing)

- Regular scans (weekly/monthly)
- Track MEDIUM severity
- Monitor for new CVEs
- Update dependencies regularly

---

## Best Practices

1. **Scan regularly**
   - Before releases
   - Weekly/monthly schedule
   - On Dockerfile changes

2. **Update base images frequently**
   ```dockerfile
   FROM python:3.11-slim  # Updates automatically
   # Better: FROM python:3.11.6-slim  # Pinned but updateable
   ```

3. **Keep dependencies current**
   - Use Dependabot
   - Update requirements.txt regularly
   - Test updates in staging first

4. **Use minimal base images**
   ```dockerfile
   # Good
   FROM python:3.11-slim  # ~150MB

   # Better
   FROM python:3.11-alpine  # ~50MB
   
   # Best (but complex)
   FROM gcr.io/distroless/python3  # ~20MB
   ```

5. **Multi-stage builds**
   - Build dependencies in one stage
   - Copy only runtime files to final image
   - Reduces attack surface

6. **Document accepted risks**
   - Use `.trivyignore` with comments
   - Track in issue tracker
   - Review periodically

---

## Troubleshooting

### Scan Takes Too Long

```yaml
# Add timeout
timeout-minutes: 15

# Or scan fewer services at once
strategy:
  max-parallel: 3
```

### False Positives

```
# Add to .trivyignore with reason
CVE-2023-12345  # Not applicable - we don't use the affected feature
```

### Too Many Vulnerabilities

Start with CRITICAL only:

```yaml
severity: 'CRITICAL'  # Focus on most important first
```

### Docker Build Fails

```yaml
# Add error handling
- name: Build Docker Image
  run: |
    cd backend/${{ matrix.service }}
    docker build -t image:test . || {
      echo "::error::Docker build failed for ${{ matrix.service }}"
      exit 1
    }
```

---

## Success Metrics

After implementing Trivy:

- ✅ Zero CRITICAL vulnerabilities in production images
- ✅ All HIGH vulnerabilities addressed or tracked
- ✅ Regular scans running (weekly/monthly)
- ✅ Vulnerability trends tracked over time
- ✅ Team aware of security posture

---

## Resources

- [Trivy Documentation](https://aquasecurity.github.io/trivy/)
- [Trivy GitHub Action](https://github.com/aquasecurity/trivy-action)
- [CVE Database](https://cve.mitre.org/)
- [NVD - National Vulnerability Database](https://nvd.nist.gov/)

---

**Status:** Ready to implement ✅

**Time to complete:** 20 minutes (setup) + ongoing (fixing vulnerabilities)

**Difficulty:** Medium 🟡
