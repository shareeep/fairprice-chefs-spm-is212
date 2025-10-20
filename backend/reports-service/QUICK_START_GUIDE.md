# Quick Start Guide: Project Report Implementation

This guide provides step-by-step instructions to implement the project report feature.

## Prerequisites

- Docker and Docker Compose installed
- Backend services running (MongoDB accessible)
- Node.js/npm installed for frontend

---

## Implementation Order

### 🔧 Phase 1: Backend Changes (30 minutes)

#### Step 1: Rename Service Folder
```bash
# Navigate to backend directory
cd backend

# Rename the service folder
mv export-report-user reports-service

# Verify
ls -la reports-service/
```

#### Step 2: Update Connection File
Edit [`reports-service/connection.py`](backend/reports-service/connection.py):

```python
# Add projects collection to return statement
def get_mongodb_connection():
    # ... existing code ...
    tasks = db["tasks"]
    subtasks = db["subtasks"]
    projects = db["projects"]  # ADD THIS LINE
    
    print(f"✅ Connected to MongoDB database: {MONGODB_DB}", flush=True)
    return client, db, tasks, subtasks, projects  # UPDATE THIS LINE
```

#### Step 3: Update Reports Service
Edit [`reports-service/reports.py`](backend/reports-service/reports.py):

Add at the top (after existing imports):
```python
from typing import Set
```

Update the connection initialization:
```python
# OLD: client, db, tasks, subtasks = get_mongodb_connection()
client, db, tasks, subtasks, projects = get_mongodb_connection()
print("🗄️  Mongo collections ready (tasks, subtasks, projects)", flush=True)
```

Add helper functions before the routes:
```python
def _parse_date(date_str: Optional[str]) -> Optional[datetime]:
    """Parse DD-MM-YYYY date string to datetime"""
    if not date_str:
        return None
    try:
        parts = date_str.split("-")
        if len(parts) == 3:
            day, month, year = map(int, parts)
            return datetime(year, month, day)
    except Exception:
        pass
    return None


def _count_unique_staff(project: Optional[Dict], tasks_list: list) -> int:
    """Count unique staff members in project"""
    staff_ids: Set[str] = set()
    
    # From project members
    if project:
        for member in project.get("members", []):
            if isinstance(member, dict):
                uid = member.get("user_id")
                if uid:
                    staff_ids.add(str(uid))
            elif member:
                staff_ids.add(str(member))
        
        # Project owner
        owner = project.get("owner_id")
        if owner:
            staff_ids.add(str(owner))
    
    # From tasks
    for task in tasks_list:
        for field in ["ownerId", "creatorId"]:
            val = task.get(field)
            if val:
                staff_ids.add(str(val))
        
        for user_id in task.get("assigned_users", []):
            if user_id:
                staff_ids.add(str(user_id))
    
    # Remove empty strings
    staff_ids.discard("")
    return len(staff_ids)


def _calculate_metrics(tasks_list: list, subtasks_map: Dict[str, list]) -> Dict[str, Any]:
    """Calculate project metrics"""
    total_tasks = len(tasks_list)
    completed_tasks = sum(1 for t in tasks_list if str(t.get("status")) == "done")
    
    # Count overdue tasks
    now = datetime.now()
    overdue_tasks = 0
    for task in tasks_list:
        if str(task.get("status")) == "done":
            continue
        due_date = _parse_date(task.get("due_date"))
        if due_date and now > due_date:
            overdue_tasks += 1
    
    overdue_pct = round((overdue_tasks / total_tasks * 100), 2) if total_tasks > 0 else 0
    
    # Regular vs recurring
    regular_count = sum(1 for t in tasks_list if not t.get("is_recurring"))
    recurring_count = total_tasks - regular_count
    
    # Subtask metrics
    total_subtasks = sum(len(subs) for subs in subtasks_map.values())
    completed_subtasks = sum(
        1 for subs in subtasks_map.values()
        for s in subs if str(s.get("status")) == "done"
    )
    
    subtask_rate = None
    if total_subtasks > 0:
        subtask_rate = round((completed_subtasks / total_subtasks * 100), 2)
    
    return {
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "overdue_tasks": overdue_tasks,
        "overdue_percentage": overdue_pct,
        "total_subtasks": total_subtasks,
        "completed_subtasks": completed_subtasks,
        "subtask_completion_rate": subtask_rate,
        "regular_tasks_count": regular_count,
        "recurring_tasks_count": recurring_count,
    }
```

Add the new endpoint (before `if __name__ == "__main__":`):
```python
@app.route("/get_project_report/<project_id>", methods=["GET"])
def get_project_report(project_id: str):
    """
    Generate comprehensive project report with all tasks and metrics.
    
    Returns:
      - project details
      - all tasks for the project
      - all subtasks for those tasks
      - calculated metrics (completion, overdue, staff count)
    """
    try:
        # Fetch project details
        project = projects.find_one({"project_id": project_id}, {"_id": 0})
        project_name = project.get("name", "Unknown Project") if project else "Unknown Project"
        
        # Query all tasks for this project
        project_match = {
            "$or": [
                {"project_id": project_id},
                {"project": project_id}
            ]
        }
        
        tasks_list = list(tasks.find(project_match, {"_id": 0}))
        print(f"📊 Found {len(tasks_list)} tasks for project {project_id}", flush=True)
        
        # Build subtasks map
        subtasks_map: Dict[str, Any] = {}
        for task in tasks_list:
            tid = task.get("taskId")
            if tid:
                st_list = list(subtasks.find({"parentTaskId": tid}, {"_id": 0}))
                subtasks_map[tid] = st_list
        
        # Calculate metrics
        metrics = _calculate_metrics(tasks_list, subtasks_map)
        
        # Count staff
        staff_count = _count_unique_staff(project, tasks_list)
        
        result = {
            "project_id": project_id,
            "project_name": project_name,
            "staff_count": staff_count,
            "tasks": tasks_list,
            "subtasks": subtasks_map,
            "metrics": metrics,
        }
        
        return jsonify(result), 200
    
    except Exception as e:
        print(f"💥 Error generating project report: {str(e)}", flush=True)
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500
```

#### Step 4: Update Docker Compose
Edit [`docker-compose.yml`](backend/docker-compose.yml):

```yaml
# REPLACE the entire export-report-user-api service with:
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

---

### 🎨 Phase 2: Frontend Changes (45 minutes)

#### Step 5: Update API Service
Edit [`frontend/src/services/reportsApi.ts`](frontend/src/services/reportsApi.ts):

Add new function at the end:
```typescript
/**
 * Fetch project report data (all tasks + metrics)
 */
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

#### Step 6: Update Report Types
Edit [`frontend/src/types/report.ts`](frontend/src/types/report.ts):

Add these types at the end:
```typescript
/**
 * Project-level metrics calculated server-side
 */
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

/**
 * Project report API response
 */
export interface ProjectReportResponse {
  project_id: string;
  project_name: string;
  staff_count: number;
  tasks: Task[];
  subtasks: Record<string, Subtask[]>;
  metrics: ProjectMetrics;
}

/**
 * Report mode selection
 */
export type ReportMode = 'user' | 'project';
```

#### Step 7: Update Report Utils
Edit [`frontend/src/utils/reportUtils.ts`](frontend/src/utils/reportUtils.ts):

Add at the end:
```typescript
/**
 * Extract tasks from project report response
 */
export function getTasksFromProjectReport(resp: ProjectReportResponse): Task[] {
  return Array.isArray(resp?.tasks) ? resp.tasks : [];
}

/**
 * Extract subtasks map from project report response
 */
export function getSubtasksMapFromProjectReport(
  resp: ProjectReportResponse
): SubtasksMap {
  return buildSubtasksMap(resp?.subtasks || {});
}

/**
 * Convert server-side ProjectMetrics to client ReportMetrics format
 */
export function convertProjectMetrics(
  serverMetrics: ProjectMetrics
): ReportMetrics {
  return {
    totalTasks: serverMetrics.total_tasks,
    completedTasks: serverMetrics.completed_tasks,
    overdueTasks: serverMetrics.overdue_tasks,
    overduePercentage: serverMetrics.overdue_percentage,
    totalSubtasks: serverMetrics.total_subtasks,
    completedSubtasks: serverMetrics.completed_subtasks,
    subtaskCompletionRate: serverMetrics.subtask_completion_rate,
    regularTasksCount: serverMetrics.regular_tasks_count,
    recurringTasksCount: serverMetrics.recurring_tasks_count,
  };
}
```

Add import at top:
```typescript
import type { ProjectMetrics } from "@/types/report";
```

#### Step 8: Update Reports Page
Edit [`frontend/src/pages/reports.tsx`](frontend/src/pages/reports.tsx):

1. Add imports:
```typescript
import { getProjectReport } from "@/services/reportsApi";
import type { ProjectReportResponse, ReportMode, ProjectMetrics } from "@/types/report";
import { 
  convertProjectMetrics,
  getTasksFromProjectReport,
  getSubtasksMapFromProjectReport 
} from "@/utils/reportUtils";
```

2. Add state for report mode (after existing state declarations):
```typescript
const [reportMode, setReportMode] = React.useState<ReportMode>('user');
const [projectMetrics, setProjectMetrics] = React.useState<ProjectMetrics | null>(null);
```

3. Update handleProjectSelect function:
```typescript
const handleProjectSelect = (project: Project) => {
  setSelectedProject(project);
  if (reportMode === 'user') {
    setCurrentView('users');
  } else {
    // Project mode: generate report immediately
    handleGenerateProjectReport(project.project_id);
  }
};
```

4. Add new handler function:
```typescript
const handleGenerateProjectReport = async (projectId: string) => {
  setCurrentView('report');
  setError(null);
  
  try {
    const resp: ProjectReportResponse = await getProjectReport(projectId);
    
    const t = getTasksFromProjectReport(resp);
    const subtasksMap = getSubtasksMapFromProjectReport(resp);
    const m = convertProjectMetrics(resp.metrics);
    
    setTasks(t);
    setMetrics(m);
    setProjectMetrics(resp.metrics);
    setGeneratedAt(new Date().toISOString());
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Failed to generate project report";
    setError(message);
  }
};
```

5. Add mode toggle in the projects view (after the title section, before the search card):
```tsx
<Card className="no-print mb-6">
  <CardHeader>
    <div className="font-semibold">Report Mode</div>
  </CardHeader>
  <CardContent>
    <div className="flex gap-2">
      <Button
        variant={reportMode === 'user' ? 'default' : 'outline'}
        onClick={() => setReportMode('user')}
        className="flex-1"
      >
        User Report
      </Button>
      <Button
        variant={reportMode === 'project' ? 'default' : 'outline'}
        onClick={() => setReportMode('project')}
        className="flex-1"
      >
        Project Report
      </Button>
    </div>
    <p className="text-xs text-slate-500 mt-2">
      {reportMode === 'user' 
        ? 'Generate report for individual users within a project'
        : 'Generate comprehensive report for entire project'}
    </p>
  </CardContent>
</Card>
```

6. Update the report view header to show mode-specific info:
```tsx
<p className="text-sm text-slate-600">
  {reportMode === 'user' 
    ? `User: ${selectedUserName || selectedUserId} • Project: ${selectedProject?.name}`
    : `Project: ${selectedProject?.name} • Staff: ${projectMetrics?.staff_count || 0}`
  }
</p>
```

7. Update the metrics display section to show staff count for project reports:
```tsx
{reportMode === 'project' && projectMetrics && (
  <div className="metric-card border rounded p-3">
    <div className="text-xs text-slate-500">Project Staff</div>
    <div className="text-2xl font-bold">{projectMetrics.staff_count}</div>
  </div>
)}
```

---

### 🧪 Phase 3: Testing (20 minutes)

#### Step 9: Restart Services
```bash
# In backend directory
docker-compose down
docker-compose build reports-service
docker-compose up -d

# Check health
curl http://localhost:5704/health

# Check logs
docker logs reports-service
```

#### Step 10: Test User Report (Regression Test)
1. Navigate to `/reports`
2. Ensure "User Report" mode is selected
3. Click a project
4. Click a user
5. Verify report generates correctly
6. Export to PDF - verify formatting

#### Step 11: Test Project Report (New Feature)
1. Click "Project Report" mode toggle
2. Click a project
3. Verify report generates immediately with:
   - Staff count
   - All project tasks
   - Correct metrics
   - Both regular and recurring tasks
4. Export to PDF - verify formatting

---

## Verification Checklist

- [ ] Backend service renamed successfully
- [ ] Docker container starts without errors
- [ ] Health endpoint returns 200
- [ ] User report endpoint still works (`/get_user_report/:userId`)
- [ ] Project report endpoint returns data (`/get_project_report/:projectId`)
- [ ] Frontend mode toggle works
- [ ] User report flow unchanged (no regression)
- [ ] Project report generates correctly
- [ ] PDF export works for both modes
- [ ] Staff count is accurate
- [ ] Metrics calculations are correct
- [ ] Overdue tasks calculated properly
- [ ] Subtask completion rate shown (or N/A if no subtasks)

---

## Troubleshooting

### Issue: Container fails to start
```bash
# Check logs
docker logs reports-service

# Common fixes:
# 1. Port already in use
docker-compose down
docker ps -a  # check for zombie containers

# 2. Build cache issues
docker-compose build --no-cache reports-service
```

### Issue: Frontend can't connect to backend
```bash
# Check if service is running
curl http://localhost:5704/health

# Check CORS configuration in reports.py
# Verify frontend is using correct URL
```

### Issue: Metrics are incorrect
```bash
# Check MongoDB data
docker exec -it <mongo-container> mongosh
use fairprice_db
db.tasks.find({project_id: "YOUR_PROJECT_ID"}).count()
db.subtasks.find().count()
```

### Issue: PDF export fails
- Check browser console for errors
- Verify html-to-image and jsPDF are installed
- Try a smaller report first
- Check CSS print styles

---

## Rollback Plan

If something goes wrong:

```bash
# 1. Stop containers
docker-compose down

# 2. Rename folder back
cd backend
mv reports-service export-report-user

# 3. Revert docker-compose.yml changes
git checkout docker-compose.yml

# 4. Restart
docker-compose up -d
```

---

## Next Steps

After successful implementation:

1. **Add Time Tracking**: Implement the time logging feature
2. **Add Tests**: Write unit and integration tests
3. **Add Filters**: Date range, status filters for project reports
4. **Performance**: Add database indexes on project_id
5. **Monitoring**: Add logging and error tracking

---

## Support

If you encounter issues:
1. Check the detailed implementation plan
2. Review architecture diagrams
3. Check Docker logs
4. Verify MongoDB connections
5. Test endpoints with curl/Postman
