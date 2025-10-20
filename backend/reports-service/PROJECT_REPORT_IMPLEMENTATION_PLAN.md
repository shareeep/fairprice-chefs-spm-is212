# Project Report Implementation Plan

## Overview
This document outlines the plan to add project-level PDF export functionality to the existing reports system. We will extend the current user report service to support both user and project reports.

## User Story
**As a Manager or HR personnel**, I want to generate and export a PDF report showing task completion metrics for entire projects, so that I can assess project health and team productivity.

## Acceptance Criteria
- ✅ Only users with Manager or HR roles can access this report generation feature
- ✅ A button is available to run a script that saves the report page as PDF
- ✅ The report contains ALL tasks tied to the selected project
- ✅ The report includes the following metrics:
  - Number of staff in the project
  - Tasks completed (count)
  - Percentage of overdue tasks
  - Time taken on the project (placeholder for future feature)
  - Subtask completion rate
- ✅ The report includes both regular tasks and recurring tasks
- ✅ The PDF export maintains proper formatting

---

## Architecture Changes

### 1. Service Rename: `export-report-user` → `reports-service`

**Rationale**: The service now handles both user and project reports, so a more general name is appropriate.

**Files to Update**:
- Rename folder: `backend/export-report-user/` → `backend/reports-service/`
- Update `docker-compose.yml` service name and container name
- Update frontend environment variables
- Update frontend API service imports

### 2. Backend Service Structure

```
backend/reports-service/
├── connection.py           # MongoDB connection (unchanged)
├── reports.py              # Flask app with both endpoints
├── requirements.txt        # Dependencies (unchanged)
├── Dockerfile              # Container config (unchanged except name)
└── PROJECT_REPORT_IMPLEMENTATION_PLAN.md
```

### 3. New Backend Endpoint

**Endpoint**: `GET /get_project_report/<project_id>`

**Query Parameters**:
- None required (project_id in path is sufficient)

**Response Schema**:
```json
{
  "project_id": "string",
  "project_name": "string",
  "staff_count": 0,
  "tasks": [],
  "subtasks": {},
  "metrics": {
    "total_tasks": 0,
    "completed_tasks": 0,
    "overdue_tasks": 0,
    "overdue_percentage": 0.0,
    "total_subtasks": 0,
    "completed_subtasks": 0,
    "subtask_completion_rate": 0.0,
    "regular_tasks_count": 0,
    "recurring_tasks_count": 0
  }
}
```

**Implementation Logic**:
1. Query all tasks for the project (using `project_id` or `project` field)
2. Fetch project details from projects collection
3. Count unique staff members (from assigned_users + owner + creator)
4. Fetch all subtasks for these tasks
5. Calculate metrics server-side
6. Return structured response

---

## Implementation Steps

### Phase 1: Backend Refactoring

#### Step 1.1: Rename Service Folder
- Rename `backend/export-report-user/` to `backend/reports-service/`
- Update all internal references

#### Step 1.2: Add Projects Collection Access
Update [`connection.py`](backend/reports-service/connection.py):
```python
def get_mongodb_connection():
    # ... existing code ...
    tasks = db["tasks"]
    subtasks = db["subtasks"]
    projects = db["projects"]  # NEW
    return client, db, tasks, subtasks, projects
```

#### Step 1.3: Implement Project Report Endpoint
Add to [`reports.py`](backend/reports-service/reports.py):
```python
@app.route("/get_project_report/<project_id>", methods=["GET"])
def get_project_report(project_id: str):
    """
    Returns comprehensive project report data including:
    - All tasks for the project
    - All subtasks for those tasks
    - Calculated metrics (completion, overdue, subtask rates)
    - Staff count
    """
    # Implementation details in code
```

**Metrics Calculation Logic**:
```python
def calculate_project_metrics(tasks, subtasks_map):
    total_tasks = len(tasks)
    completed_tasks = sum(1 for t in tasks if t.get("status") == "done")
    
    # Overdue: now > due_date AND status != "done"
    now = datetime.now()
    overdue_tasks = 0
    for task in tasks:
        if task.get("status") == "done":
            continue
        due_date_str = task.get("due_date")
        if due_date_str:
            due_date = parse_date(due_date_str)
            if due_date and now > due_date:
                overdue_tasks += 1
    
    overdue_percentage = (overdue_tasks / total_tasks * 100) if total_tasks > 0 else 0
    
    # Subtask metrics
    total_subtasks = sum(len(subs) for subs in subtasks_map.values())
    completed_subtasks = sum(
        1 for subs in subtasks_map.values() 
        for s in subs if s.get("status") == "done"
    )
    subtask_completion_rate = (
        (completed_subtasks / total_subtasks * 100) 
        if total_subtasks > 0 else None
    )
    
    # Task type breakdown
    regular_tasks = sum(1 for t in tasks if not t.get("is_recurring"))
    recurring_tasks = total_tasks - regular_tasks
    
    return {
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "overdue_tasks": overdue_tasks,
        "overdue_percentage": round(overdue_percentage, 2),
        "total_subtasks": total_subtasks,
        "completed_subtasks": completed_subtasks,
        "subtask_completion_rate": round(subtask_completion_rate, 2) if subtask_completion_rate else None,
        "regular_tasks_count": regular_tasks,
        "recurring_tasks_count": recurring_tasks
    }
```

**Staff Count Logic**:
```python
def count_project_staff(project, tasks):
    """Count unique staff members involved in project"""
    staff_ids = set()
    
    # Add project members
    if project and "members" in project:
        for member in project.get("members", []):
            if isinstance(member, dict):
                staff_ids.add(member.get("user_id"))
            else:
                staff_ids.add(member)
    
    # Add project owner
    if project and "owner_id" in project:
        staff_ids.add(project["owner_id"])
    
    # Add all users from tasks (owner, creator, assigned)
    for task in tasks:
        if "ownerId" in task:
            staff_ids.add(task["ownerId"])
        if "creatorId" in task:
            staff_ids.add(task["creatorId"])
        for user_id in task.get("assigned_users", []):
            staff_ids.add(user_id)
    
    # Remove None/empty values
    staff_ids.discard(None)
    staff_ids.discard("")
    
    return len(staff_ids)
```

### Phase 2: Docker Configuration Updates

#### Step 2.1: Update docker-compose.yml
Change service name from `export-report-user-api` to `reports-service`:

```yaml
reports-service:
  build:
    context: ./reports-service
    dockerfile: Dockerfile
  container_name: reports-service
  env_file:
    - ./.env
  ports:
    - "${REPORTS_SERVICE_PORT:-5704}:5704"
  volumes:
    - ./reports-service:/app
    - /app/__pycache__
  restart: unless-stopped
  healthcheck:
    test: ["CMD", "curl", "-f", "http://localhost:5704/health"]
    interval: 30s
    timeout: 10s
    retries: 3
    start_period: 40s
```

### Phase 3: Frontend Updates

#### Step 3.1: Update Environment Variables
Update frontend `.env` or service configuration:
```
VITE_REPORTS_SERVICE_URL=http://localhost:5704
```

#### Step 3.2: Update Frontend API Service
Update [`frontend/src/services/reportsApi.ts`](frontend/src/services/reportsApi.ts):

Add new function:
```typescript
export async function getProjectReport(
  projectId: string
): Promise<ProjectReportResponse> {
  const url = `${REPORTS_BASE_URL}/get_project_report/${encodeURIComponent(projectId)}`;
  
  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Failed to fetch project report (${res.status}): ${text || res.statusText}`
    );
  }
  return (await res.json()) as ProjectReportResponse;
}
```

#### Step 3.3: Add Project Report Types
Update [`frontend/src/types/report.ts`](frontend/src/types/report.ts):

```typescript
export interface ProjectMetrics {
  total_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
  overdue_percentage: number;
  total_subtasks: number;
  completed_subtasks: number;
  subtask_completion_rate: number | null;
  regular_tasks_count: number;
  recurring_tasks_count: number;
}

export interface ProjectReportResponse {
  project_id: string;
  project_name: string;
  staff_count: number;
  tasks: Task[];
  subtasks: Record<string, Subtask[]>;
  metrics: ProjectMetrics;
}

export type ReportMode = 'user' | 'project';
```

#### Step 3.4: Update Reports Page UI
Update [`frontend/src/pages/reports.tsx`](frontend/src/pages/reports.tsx):

**Key Changes**:
1. Add mode state: `const [reportMode, setReportMode] = useState<ReportMode>('user')`
2. Add mode toggle in project list view
3. Handle project selection differently based on mode:
   - User mode: Navigate to users list → select user → generate user report
   - Project mode: Navigate directly to project report generation
4. Add project report rendering section
5. Update PDF export to work with both report types

**UI Flow for Project Mode**:
```
Projects List (with "User Report" / "Project Report" toggle)
  ↓ (Click project in Project mode)
Project Report View (with metrics and task table)
  ↓ (Click Export PDF)
PDF Downloaded
```

#### Step 3.5: Add Project Report Utils
Update [`frontend/src/utils/reportUtils.ts`](frontend/src/utils/reportUtils.ts):

Add helper functions:
```typescript
export function getProjectReportMetrics(resp: ProjectReportResponse): ProjectMetrics {
  return resp.metrics;
}

export function getTasksFromProjectReport(resp: ProjectReportResponse): Task[] {
  return Array.isArray(resp?.tasks) ? resp.tasks : [];
}

export function getSubtasksMapFromProjectReport(resp: ProjectReportResponse): SubtasksMap {
  return buildSubtasksMap(resp?.subtasks || {});
}
```

---

## UI/UX Design

### Reports Page Layout

```
┌─────────────────────────────────────────────────────────┐
│  Task Performance Reports                               │
│  Manager/HR only                                        │
│                                                         │
│  ┌──────────────────────────────────────────────┐     │
│  │  Report Mode:  [User Report] [Project Report] │     │
│  └──────────────────────────────────────────────┘     │
│                                                         │
│  ┌──────────────────────────────────────────────┐     │
│  │  [Search Projects...]                        │     │
│  └──────────────────────────────────────────────┘     │
│                                                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │
│  │ Project A   │  │ Project B   │  │ Project C   │   │
│  │ Active      │  │ Active      │  │ Completed   │   │
│  │ 5 members   │  │ 3 members   │  │ 8 members   │   │
│  └─────────────┘  └─────────────┘  └─────────────┘   │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Project Report View

```
┌─────────────────────────────────────────────────────────┐
│  ← Back to Projects           [Export to PDF]          │
│                                                         │
│  Project Task Performance Report                       │
│  Project: Marketing Campaign Q4                        │
│  Generated: Dec 20, 2025 2:30 PM                       │
│                                                         │
│  ┌─────────────────────────────────────────────────┐  │
│  │  Summary Metrics                                │  │
│  │  ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐      │  │
│  │  │ Staff │ │ Tasks │ │Overdue│ │Subtask│      │  │
│  │  │   8   │ │15/20  │ │ 3(15%)│ │45/50  │      │  │
│  │  └───────┘ └───────┘ └───────┘ └───────┘      │  │
│  │  Regular: 18 • Recurring: 2                    │  │
│  └─────────────────────────────────────────────────┘  │
│                                                         │
│  ┌─────────────────────────────────────────────────┐  │
│  │  Task Details                                   │  │
│  │  ┌──────────────────────────────────────────┐  │  │
│  │  │ ID    │Title  │Status│Priority│Due│Recur│  │  │
│  │  │ TSK-1 │Setup  │Done  │1       │...│No   │  │  │
│  │  │ TSK-2 │Design │To Do │2       │...│Yes  │  │  │
│  │  └──────────────────────────────────────────┘  │  │
│  └─────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

---

## Time Tracking (Future Feature)

**Note**: Time tracking functionality will be implemented separately. For now:
- Display "Time Taken: Coming Soon" or omit the metric
- Backend should include placeholder field in response
- Frontend should gracefully handle missing time data

**Future Implementation** (when ready):
- Add `time_logs` collection with schema:
  ```json
  {
    "log_id": "string",
    "user_id": "string",
    "project_id": "string",
    "hours": 0,
    "date": "ISO string",
    "department": "string",
    "team": "string"
  }
  ```
- Aggregate total hours per project
- Display in project report metrics

---

## Testing Checklist

### Backend Tests
- [ ] Health check endpoint still works
- [ ] User report endpoint still works (no regression)
- [ ] Project report endpoint returns correct data
- [ ] Metrics calculations are accurate
- [ ] Staff count includes all unique users
- [ ] Handles projects with no tasks
- [ ] Handles projects with no subtasks
- [ ] Handles invalid project IDs

### Frontend Tests
- [ ] Mode toggle works correctly
- [ ] User report flow still works (no regression)
- [ ] Project report flow generates correctly
- [ ] PDF export works for both modes
- [ ] Role-based access works (Manager/HR only)
- [ ] Search and filtering work
- [ ] Error handling displays properly
- [ ] Loading states work correctly

### Integration Tests
- [ ] Docker containers start successfully
- [ ] Service renaming doesn't break anything
- [ ] Environment variables propagate correctly
- [ ] All endpoints accessible via frontend

---

## Deployment Steps

1. **Stop running containers**: `docker-compose down`
2. **Rename service folder**: `mv export-report-user reports-service`
3. **Update docker-compose.yml** with new service name
4. **Update frontend references** to new service name
5. **Rebuild containers**: `docker-compose build reports-service`
6. **Start containers**: `docker-compose up -d`
7. **Verify health**: `curl http://localhost:5704/health`
8. **Test user report** (ensure no regression)
9. **Test project report** (new functionality)

---

## Migration Notes

### Breaking Changes
- Service name changes from `export-report-user-api` to `reports-service`
- Container name changes
- Frontend environment variable may need update

### Backward Compatibility
- User report endpoint remains unchanged: `/get_user_report/<user_id>`
- Response formats remain the same
- No database schema changes required

---

## Success Criteria

✅ **Feature Complete When**:
1. Both user and project reports work correctly
2. PDF export works for both report types
3. All metrics calculate accurately
4. Role-based access control enforced
5. No regression in existing user report functionality
6. Docker deployment successful
7. Documentation updated

---

## Future Enhancements

1. **Time Tracking Integration**
   - Add time logging UI
   - Integrate with project reports
   - Show per-user time breakdown

2. **Enhanced Filtering**
   - Date range filters for project reports
   - Status filters (active/completed projects)
   - Department-based filtering

3. **Export Formats**
   - Excel/CSV export option
   - Email report delivery
   - Scheduled reports

4. **Analytics Dashboard**
   - Project health scores
   - Trend analysis
   - Comparative metrics

---

## Questions & Clarifications

- ✅ Time tracking will be implemented later - use placeholder for now
- ✅ Rename service to `reports-service` to encompass both functions
- ✅ Add "Export Project Mode" toggle on reports page
- ✅ Reuse existing infrastructure (MongoDB, Docker, etc.)
