# Task Report PDF Export - Implementation Plan

## Overview
Implement a PDF report generation feature that allows Managers and HR personnel to view and export task completion metrics for individual users within selected projects.

## User Story
**As a** Manager or HR personnel  
**I want to** generate and export a PDF report showing task completion metrics for individual users  
**So that** I can evaluate staff performance and identify areas for support

## Acceptance Criteria
✅ Only users with Manager or HR roles can access this report generation feature  
✅ A button is available to export the report page as PDF  
✅ The report includes the following metrics for the selected user:
  - Tasks completed (count)
  - Percentage of overdue tasks
  - Subtask completion rate (if subtasks exist)
✅ The report includes regular tasks and recurring tasks  
✅ The PDF export maintains proper formatting and is suitable for archival/presentation purposes

---

## Architecture Overview

### Flow Diagram

```mermaid
graph TD
    A[Manager/HR User] --> B[Navigate to Reports Page]
    B --> C[Select Project]
    C --> D[Select User from Project]
    D --> E[Choose Date Range - Default: All Time]
    E --> F[Frontend: Fetch User's Tasks + Subtasks]
    F --> G[Backend: Get User Report Data]
    G --> H[Calculate Metrics on Frontend]
    H --> I[Display Report on Screen]
    I --> J[Click Export to PDF Button]
    J --> K[Browser Print Dialog Opens]
    K --> L[Save as PDF]
```

### Data Flow

```mermaid
sequenceDiagram
    participant User as Manager/HR
    participant Frontend as Reports Page
    participant TasksAPI as Tasks Service :5702
    participant SubtasksAPI as Subtasks Service :5799
    participant MongoDB as MongoDB

    User->>Frontend: Select Project & User
    Frontend->>TasksAPI: GET /get_tasks/{userId}
    TasksAPI->>MongoDB: Query tasks by userId
    MongoDB-->>TasksAPI: Return tasks
    TasksAPI-->>Frontend: Tasks data
    
    Frontend->>SubtasksAPI: GET /get_subtasks/{taskId} (for each task)
    SubtasksAPI->>MongoDB: Query subtasks
    MongoDB-->>SubtasksAPI: Return subtasks
    SubtasksAPI-->>Frontend: Subtasks data
    
    Frontend->>Frontend: Calculate Metrics
    Frontend->>User: Display Report
    User->>Frontend: Click Export PDF
    Frontend->>Frontend: Trigger window.print()
    Frontend->>User: Browser Print Dialog
```

---

## Implementation Details

### 1. Backend Changes - New Reports Service

Following the existing backend pattern, we'll create a dedicated `reports` service:

#### 1.1 New Reports Service Structure
```
backend/reports/
├── Dockerfile
├── requirements.txt
├── connection.py (connect to MongoDB)
├── reports.py (main Flask app)
└── utils/
    └── metrics.py (metric calculation helpers)
```

#### 1.2 Reports Service Files

**File**: `backend/reports/reports.py`
```python
import os
from datetime import datetime
from flask import Flask, jsonify, request
from flask_cors import CORS
from connection import get_mongodb_connection

app = Flask(__name__)
CORS(app, resources={
    r"/*": {
        "origins": ["http://localhost:5173", "http://localhost:3000", "*"],
        "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})

# Initialize MongoDB connection
client, db, tasks, subtasks = get_mongodb_connection()

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy', 'service': 'reports-api'}), 200

@app.route("/get_user_report/<user_id>", methods=["GET"])
def get_user_report(user_id):
    """
    Get comprehensive task and subtask data for a specific user
    Supports filtering by project and date range
    """
    try:
        project_id = request.args.get("project_id")
        start_date = request.args.get("start_date")  # ISO format
        end_date = request.args.get("end_date")      # ISO format
        
        # Build query for tasks
        query = {
            "$or": [
                {"ownerId": user_id},
                {"assigned_users": {"$in": [user_id]}}
            ]
        }
        
        # Add project filter
        if project_id and project_id != "all":
            query["project"] = project_id
            
        # Add date range filter if provided
        if start_date or end_date:
            date_query = {}
            if start_date:
                date_query["$gte"] = start_date
            if end_date:
                date_query["$lte"] = end_date
            query["datetime_created"] = date_query
        
        # Fetch tasks
        tasks_list = list(tasks.find(query, {"_id": 0}))
        
        # Fetch subtasks for each task
        subtasks_map = {}
        for task in tasks_list:
            task_id = task.get("taskId")
            if task_id:
                task_subtasks = list(subtasks.find(
                    {"parentTaskId": task_id},
                    {"_id": 0}
                ))
                subtasks_map[task_id] = task_subtasks
        
        return jsonify({
            "user_id": user_id,
            "tasks": tasks_list,
            "subtasks": subtasks_map,
            "count": len(tasks_list)
        }), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5704, debug=True)
else:
    print("🚀 Reports service is ready!", flush=True)
```

**File**: `backend/reports/connection.py`
```python
import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

def get_mongodb_connection():
    """
    Establish MongoDB connection and return collections
    """
    try:
        MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017/")
        DB_NAME = os.getenv("DB_NAME", "project_management")
        
        client = MongoClient(MONGODB_URI)
        db = client[DB_NAME]
        
        tasks = db["tasks"]
        subtasks = db["subtasks"]
        
        print(f"✅ Connected to MongoDB: {DB_NAME}", flush=True)
        
        return client, db, tasks, subtasks
    except Exception as e:
        print(f"❌ MongoDB connection failed: {str(e)}", flush=True)
        raise
```

**File**: `backend/reports/requirements.txt`
```
Flask==3.0.0
flask-cors==4.0.0
pymongo==4.6.1
python-dotenv==1.0.0
gunicorn==21.2.0
```

**File**: `backend/reports/Dockerfile`
```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Expose port
EXPOSE 5704

# Run with gunicorn
CMD ["gunicorn", "--bind", "0.0.0.0:5704", "--workers", "1", "--threads", "2", "--timeout", "120", "reports:app"]
```

#### 1.3 Update Docker Compose
**File**: `backend/docker-compose.yml`

Add reports service:
```yaml
  reports-api:
    build:
      context: ./reports
      dockerfile: Dockerfile
    container_name: reports-api
    env_file:
      - ./.env
    ports:
      - "${REPORTS_API_PORT:-5704}:5704"
    volumes:
      - ./reports:/app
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

### 2. Frontend Implementation

#### 2.1 New Page: Reports
**File**: `frontend/src/pages/reports.tsx`

**Key Features**:
- Role-based access (Manager/HR only)
- Project selection dropdown
- User selection dropdown (filtered by project members)
- Date range picker with "All Time" default
- Report display section
- Export to PDF button

**State Management**:
```typescript
const [selectedProject, setSelectedProject] = useState<string>("")
const [selectedUser, setSelectedUser] = useState<string>("")
const [dateRange, setDateRange] = useState<{start: string, end: string}>({
  start: "", 
  end: ""
})
const [reportData, setReportData] = useState<ReportData | null>(null)
const [loading, setLoading] = useState(false)
```

**Component Structure**:
```
Reports Page
├── Header (Title + Role Check)
├── Filters Section
│   ├── Project Dropdown
│   ├── User Dropdown (filtered by project)
│   └── Date Range Picker
├── Generate Report Button
├── Report Display Section
│   ├── User Info Header
│   ├── Metrics Cards
│   │   ├── Total Tasks
│   │   ├── Completed Tasks
│   │   ├── Overdue Percentage
│   │   └── Subtask Completion Rate
│   ├── Task List Table
│   └── Export PDF Button
└── Print CSS Styles
```

#### 2.2 Report Data Type
**File**: `frontend/src/types/report.ts` (new file)

```typescript
export interface ReportMetrics {
  totalTasks: number
  completedTasks: number
  overdueTasks: number
  overduePercentage: number
  totalSubtasks: number
  completedSubtasks: number
  subtaskCompletionRate: number | null
  regularTasksCount: number
  recurringTasksCount: number
}

export interface ReportData {
  userId: string
  userName: string
  userRole: string
  projectId: string
  projectName: string
  dateRange: {
    start: string
    end: string
  }
  generatedAt: string
  tasks: Task[]
  metrics: ReportMetrics
}
```

#### 2.3 Metric Calculation Logic
**File**: `frontend/src/utils/reportUtils.ts` (new file)

```typescript
import { Task } from "@/types/project"

export interface SubtaskData {
  subtaskId: string
  status: string
  // ... other fields
}

/**
 * Calculate if a task is overdue
 * Overdue = date_now > due_date AND status !== "done"
 */
export function isTaskOverdue(task: Task): boolean {
  if (task.status === "done") return false
  if (!task.due_date) return false
  
  // Parse DD-MM-YYYY format
  const [day, month, year] = task.due_date.split('-').map(Number)
  const dueDate = new Date(year, month - 1, day)
  const now = new Date()
  
  return now > dueDate
}

/**
 * Calculate report metrics
 */
export function calculateMetrics(
  tasks: Task[],
  subtasksMap: Map<string, SubtaskData[]>
): ReportMetrics {
  const totalTasks = tasks.length
  const completedTasks = tasks.filter(t => t.status === "done").length
  const overdueTasks = tasks.filter(isTaskOverdue).length
  const overduePercentage = totalTasks > 0 
    ? (overdueTasks / totalTasks) * 100 
    : 0
  
  // Count regular vs recurring
  const regularTasksCount = tasks.filter(t => !t.is_recurring).length
  const recurringTasksCount = tasks.filter(t => t.is_recurring).length
  
  // Calculate subtask metrics
  let totalSubtasks = 0
  let completedSubtasks = 0
  
  tasks.forEach(task => {
    const subtasks = subtasksMap.get(task.taskId) || []
    totalSubtasks += subtasks.length
    completedSubtasks += subtasks.filter(s => s.status === "done").length
  })
  
  const subtaskCompletionRate = totalSubtasks > 0
    ? (completedSubtasks / totalSubtasks) * 100
    : null
  
  return {
    totalTasks,
    completedTasks,
    overdueTasks,
    overduePercentage: Math.round(overduePercentage * 100) / 100,
    totalSubtasks,
    completedSubtasks,
    subtaskCompletionRate: subtaskCompletionRate !== null 
      ? Math.round(subtaskCompletionRate * 100) / 100 
      : null,
    regularTasksCount,
    recurringTasksCount
  }
}

/**
 * Format date for display
 */
export function formatReportDate(date: Date): string {
  return date.toLocaleString('en-SG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}
```

#### 2.4 API Integration
**File**: `frontend/src/services/apiRoutes.ts`

Add report routes:
```typescript
export const API_ROUTES = {
  // ... existing routes
  
  // Reports (uses existing task/subtask endpoints)
  reports: {
    userTasks: (userId: string) => `/get_tasks/${userId}`,
    taskSubtasks: (taskId: string) => `/get_subtasks/${taskId}`,
  },
}
```

#### 2.5 Navigation Update
**File**: `frontend/src/components/Navigation.tsx`

Add Reports link (conditional on role):
```typescript
{(user?.role === 'Manager' || user?.role === 'HR') && (
  <NavLink
    to="/reports"
    className={({ isActive }) =>
      `flex items-center gap-3 rounded-lg px-3 py-2 transition-all hover:text-primary ${
        isActive
          ? 'bg-muted text-primary'
          : 'text-muted-foreground'
      }`
    }
  >
    <FileText className="h-5 w-5" />
    Reports
  </NavLink>
)}
```

#### 2.6 Routing Update
**File**: `frontend/src/main.tsx`

Add route:
```typescript
import Reports from "./pages/reports"

// In the router configuration
<Route
  path="/reports"
  element={
    <ProtectedRoute requiredRoles={['Manager', 'HR']}>
      <Reports />
    </ProtectedRoute>
  }
/>
```

#### 2.7 Print CSS Styling
**File**: `frontend/src/pages/reports.tsx` (embedded styles)

```css
@media print {
  /* Hide navigation, filters, and export button */
  nav, 
  .no-print,
  .filters-section,
  .export-button {
    display: none !important;
  }
  
  /* Optimize for print */
  body {
    background: white;
  }
  
  .report-container {
    width: 100%;
    max-width: none;
    padding: 20px;
  }
  
  /* Prevent page breaks inside cards */
  .metric-card,
  .task-row {
    page-break-inside: avoid;
  }
  
  /* Add page breaks between major sections */
  .task-table {
    page-break-before: always;
  }
  
  /* Ensure good contrast */
  * {
    color: black !important;
    background: white !important;
  }
  
  /* Keep borders visible */
  .border {
    border-color: #333 !important;
  }
}
```

---

## Implementation Steps (Detailed)

### Phase 1: Data Verification ✓
**Current Status**: Completed during planning

**Findings**:
- Tasks have `datetime_created` (ISO format) and `due_date` (DD-MM-YYYY)
- Status values: "to_do", "in_progress", "done", "blocked"
- "done" = completed
- Tasks include `is_recurring` boolean field
- Subtasks have similar structure with `status` field
- No "completed_date" timestamp exists (only creation and due dates)

### Phase 2: Backend Setup
**Duration**: 30 minutes

1. **Verify existing endpoints are sufficient**
   - Test `/get_tasks/<userId>` returns all user tasks
   - Test `/get_subtasks/<taskId>` returns task subtasks
   - Decision: Use existing endpoints (no backend changes needed)

2. **If enhanced filtering needed** (Optional)
   - Add `/get_user_report/<user_id>` endpoint to `tasks.py`
   - Add project and date range query parameters
   - Test with sample data

### Phase 3: Frontend - Type Definitions
**Duration**: 15 minutes

1. Create `frontend/src/types/report.ts`
2. Define `ReportMetrics` and `ReportData` interfaces
3. Export types for use across components

### Phase 4: Frontend - Utility Functions
**Duration**: 45 minutes

1. Create `frontend/src/utils/reportUtils.ts`
2. Implement `isTaskOverdue()` function
3. Implement `calculateMetrics()` function
4. Implement date formatting helpers
5. Add unit tests for metric calculations (optional but recommended)

### Phase 5: Frontend - Reports Page UI
**Duration**: 2-3 hours

1. **Create base page structure**
   - File: `frontend/src/pages/reports.tsx`
   - Add role-based access check
   - Create page layout with header

2. **Implement filter section**
   - Project dropdown (from existing projects API)
   - User dropdown (filtered by selected project members)
   - Date range picker (with "All Time" default)
   - "Generate Report" button

3. **Implement report display section**
   - User info header (name, role, department)
   - Metrics cards grid (4 cards):
     - Total Tasks
     - Completed Tasks (with percentage)
     - Overdue Tasks (with percentage)
     - Subtask Completion Rate (if applicable)
   - Task details table
   - Summary section for recurring vs regular tasks

4. **Add data fetching logic**
   - Fetch projects on mount
   - Fetch project members when project selected
   - Fetch tasks and subtasks when user selected
   - Calculate metrics from fetched data
   - Handle loading and error states

5. **Implement PDF export**
   - Add "Export to PDF" button
   - Implement `handlePrint()` function calling `window.print()`
   - Add print-specific CSS styles
   - Test PDF output formatting

### Phase 6: Frontend - Navigation & Routing
**Duration**: 30 minutes

1. **Update Navigation**
   - File: `frontend/src/components/Navigation.tsx`
   - Add Reports link with FileText icon
   - Make visible only to Manager/HR roles

2. **Update Routing**
   - File: `frontend/src/main.tsx`
   - Add `/reports` route
   - Wrap with `ProtectedRoute` for Manager/HR only

3. **Update API Routes**
   - File: `frontend/src/services/apiRoutes.ts`
   - Add report-related endpoints (using existing task/subtask routes)

### Phase 7: Testing
**Duration**: 1-2 hours

1. **Role-based Access Testing**
   - Test Manager can access Reports page
   - Test HR can access Reports page
   - Test Staff cannot access Reports page (redirect)
   - Test direct URL navigation with different roles

2. **Functionality Testing**
   - Test project selection populates user dropdown
   - Test user selection fetches correct tasks
   - Test date range filtering (if implemented)
   - Test "All Time" shows all tasks
   - Test metrics calculations with various scenarios:
     - User with no tasks
     - User with all completed tasks
     - User with overdue tasks
     - User with/without subtasks

3. **PDF Export Testing**
   - Test print preview formatting
   - Test actual PDF save
   - Verify all metrics are visible
   - Verify task list is readable
   - Check page breaks are appropriate
   - Test on different browsers (Chrome, Firefox, Edge)

4. **Edge Cases**
   - Empty project (no members)
   - User with no tasks
   - Tasks with no due dates
   - Tasks with no subtasks
   - Very long task lists (pagination/scrolling)

---

## Files to Create/Modify

### New Backend Files
```
backend/reports/
├── Dockerfile
├── requirements.txt
├── connection.py
└── reports.py
```

### New Frontend Files
```
frontend/src/pages/reports.tsx
frontend/src/types/report.ts
frontend/src/utils/reportUtils.ts
frontend/src/services/reportsApi.ts
frontend/src/hooks/useReports.ts
frontend/src/components/reports/
├── ReportFilters.tsx
├── ReportMetrics.tsx
├── ReportTaskTable.tsx
└── ExportButton.tsx
```

### Modified Files
```
backend/docker-compose.yml (add reports service)
backend/.env (add REPORTS_API_PORT=5704 if needed)
frontend/src/main.tsx (add /reports routing)
frontend/src/components/Navigation.tsx (add Reports link)
frontend/src/services/apiRoutes.ts (add report routes)
```

---

## Technical Considerations

### 1. Date Handling
- Tasks only have `datetime_created` and `due_date`
- No "completion date" exists
- For date range filtering: use `datetime_created` (when task was created)
- For overdue calculation: compare `due_date` with current date

### 2. Status Mapping
- Use `status === "done"` for all "completed" calculations
- Overdue logic: `date_now > due_date AND status !== "done"`

### 3. Recurring Tasks
- Include both regular and recurring tasks in report
- Display breakdown: "X regular tasks, Y recurring tasks"
- Treat recurring task instances as separate tasks

### 4. Subtask Handling
- Fetch subtasks for each task individually
- If a task has no subtasks, omit subtask completion rate OR show "N/A"
- Subtask completion rate = (completed subtasks / total subtasks) × 100

### 5. PDF Generation Approach
**Simple Browser Print** (Recommended for school project):
- Use `window.print()` to open browser's native print dialog
- Users can save as PDF from print dialog
- Pros: Simple, no dependencies, works in all browsers
- Cons: Less control over PDF formatting

**Alternative**: Library-based PDF Generation (Not recommended for simplicity)
- Libraries like `jsPDF` or `react-pdf`
- More complex, adds dependencies
- Overkill for this use case

### 6. Performance Optimization
- Fetch subtasks in parallel for all tasks (Promise.all)
- Cache project and user data to avoid repeated API calls
- Show loading states during data fetching

### 7. Security
- Role-based access enforced both:
  - Frontend: ProtectedRoute component
  - Backend: Each API endpoint should verify user role
- Use existing auth context for role checks

---

## UI/UX Design Mockup

### Reports Page Layout

```
┌─────────────────────────────────────────────────────────┐
│  📊 Task Performance Reports                             │
│  Only accessible to Managers and HR Personnel            │
├─────────────────────────────────────────────────────────┤
│  Filters (no-print class):                              │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────┐   │
│  │ Project▼   │  │ User▼      │  │ Date Range   │   │
│  │ Project A   │  │ John Doe   │  │ All Time ▼   │   │
│  └─────────────┘  └─────────────┘  └──────────────┘   │
│                           [Generate Report] Button      │
├─────────────────────────────────────────────────────────┤
│  Report Container:                                      │
│                                                          │
│  Task Performance Report                                │
│  User: John Doe (Staff - Engineering Team)              │
│  Project: Project A                                      │
│  Generated: January 19, 2025 at 2:30 PM                │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   │
│                                                          │
│  Metrics Summary:                                        │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐         │
│  │ Total Tasks│ │ Completed  │ │  Overdue   │         │
│  │     25     │ │  18 (72%) │ │   3 (12%)  │         │
│  └────────────┘ └────────────┘ └────────────┘         │
│                                                          │
│  ┌────────────────────────────┐                        │
│  │   Subtask Completion       │                        │
│  │      45 / 60 (75%)        │                        │
│  └────────────────────────────┘                        │
│                                                          │
│  Task Breakdown:                                        │
│  • Regular Tasks: 20                                    │
│  • Recurring Tasks: 5                                   │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   │
│                                                          │
│  Task Details:                                          │
│  ┌─────────────────────────────────────────────────┐  │
│  │ Task ID │ Title      │ Status │ Due Date │ ... │  │
│  ├─────────────────────────────────────────────────┤  │
│  │ TSK-001 │ Design UI  │ Done   │15-01-25 │ ... │  │
│  │ TSK-002 │ Setup API  │ Done   │16-01-25 │ ... │  │
│  │ TSK-003 │ Write Docs │ To Do  │20-01-25 │ ... │  │
│  └─────────────────────────────────────────────────┘  │
│                                                          │
│                         [Export to PDF] Button           │
└─────────────────────────────────────────────────────────┘
```

---

## Acceptance Criteria Verification

| Criteria | Implementation | Status |
|----------|---------------|---------|
| Only Manager/HR can access | ProtectedRoute + role check | ✅ |
| Button to export PDF | "Export to PDF" button + window.print() | ✅ |
| Tasks completed count | calculateMetrics() function | ✅ |
| Overdue percentage | isTaskOverdue() + calculation | ✅ |
| Subtask completion rate | Fetch subtasks + calculate rate | ✅ |
| Include recurring tasks | No filter on is_recurring | ✅ |
| Proper PDF formatting | Print CSS + @media print | ✅ |

---

## Success Metrics

1. **Functionality**: All metrics calculate correctly
2. **Access Control**: Only Manager/HR can access the page
3. **PDF Quality**: Report is readable and professional in PDF form
4. **Performance**: Page loads and generates report within 3 seconds
5. **User Experience**: Intuitive workflow with clear instructions

---

## Future Enhancements (Not in Scope)

1. Export to Excel/CSV format
2. Email report functionality
3. Scheduled reports (weekly/monthly automatic generation)
4. Comparison reports (multiple users side-by-side)
5. Historical trend analysis
6. Custom report templates
7. Chart visualizations (completion trends over time)

---

## Questions for Review

1. ✅ **Confirmed**: Use "done" status as "completed"
2. ✅ **Confirmed**: Project selection first, then user selection
3. ✅ **Confirmed**: New "Reports" page in navigation
4. ✅ **Confirmed**: Date range with "All Time" default
5. **Pending**: Should we add project filter to backend or handle filtering on frontend?
6. **Pending**: Maximum number of tasks to display in report (pagination needed)?
7. **Pending**: Should report show task priority and other details in table?

---

## Estimated Timeline

| Phase | Duration | Complexity |
|-------|----------|------------|
| Phase 1: Data Verification | ✅ Done | Easy |
| Phase 2: Backend Setup | 30 min | Easy |
| Phase 3: Type Definitions | 15 min | Easy |
| Phase 4: Utility Functions | 45 min | Medium |
| Phase 5: Reports Page UI | 2-3 hours | Medium |
| Phase 6: Navigation/Routing | 30 min | Easy |
| Phase 7: Testing | 1-2 hours | Medium |
| **Total** | **5-7 hours** | **Medium** |

---

## Next Steps

Once you approve this plan, I recommend switching to **Code mode** to implement the solution. The implementation will follow this sequence:

1. Create type definitions and utility functions
2. Create the Reports page component
3. Update navigation and routing
4. Add print CSS styling
5. Test and refine

Would you like me to proceed with implementation, or do you have any changes to this plan?