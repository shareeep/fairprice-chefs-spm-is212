# Project Report Architecture Diagram

## System Overview

```mermaid
graph TB
    subgraph Frontend["Frontend (React)"]
        ReportsPage["Reports Page<br/>(reports.tsx)"]
        ReportsAPI["Reports API Service<br/>(reportsApi.ts)"]
        ReportTypes["Report Types<br/>(report.ts)"]
        ReportUtils["Report Utils<br/>(reportUtils.ts)"]
    end

    subgraph Backend["Backend Services"]
        ReportsService["Reports Service<br/>(Port 5704)"]
        ProjectsService["Projects Service<br/>(Port 5000)"]
    end

    subgraph Database["MongoDB"]
        TasksColl["tasks collection"]
        SubtasksColl["subtasks collection"]
        ProjectsColl["projects collection"]
    end

    ReportsPage -->|"User/Project Mode Toggle"| ReportsPage
    ReportsPage -->|"getUserReport(userId, projectId)"| ReportsAPI
    ReportsPage -->|"getProjectReport(projectId)"| ReportsAPI
    ReportsAPI -->|"GET /get_user_report/:userId"| ReportsService
    ReportsAPI -->|"GET /get_project_report/:projectId"| ReportsService
    
    ReportsService -->|"Query tasks"| TasksColl
    ReportsService -->|"Query subtasks"| SubtasksColl
    ReportsService -->|"Query project details"| ProjectsColl
    
    ReportsService -->|"Return JSON response"| ReportsAPI
    ReportsAPI -->|"Update state"| ReportsPage
    ReportsPage -->|"Export to PDF"| ReportsPage
    
    ReportTypes -.->|"Type definitions"| ReportsPage
    ReportUtils -.->|"Calculations & formatting"| ReportsPage

    style ReportsService fill:#e1f5ff
    style ReportsPage fill:#fff4e1
    style TasksColl fill:#e8f5e9
    style SubtasksColl fill:#e8f5e9
    style ProjectsColl fill:#e8f5e9
```

## Data Flow: User Report

```mermaid
sequenceDiagram
    actor User as Manager/HR
    participant UI as Reports Page
    participant API as Reports API
    participant Service as Reports Service
    participant DB as MongoDB

    User->>UI: Select Project
    UI->>UI: Show project members
    User->>UI: Select User
    UI->>API: getUserReport(userId, projectId)
    API->>Service: GET /get_user_report/:userId?project_id=X
    Service->>DB: Query tasks (user+project filter)
    DB-->>Service: Return tasks
    Service->>DB: Query subtasks for tasks
    DB-->>Service: Return subtasks
    Service-->>API: JSON response
    API-->>UI: UserReportResponse
    UI->>UI: Calculate metrics
    UI->>UI: Render report
    User->>UI: Click Export PDF
    UI->>UI: Generate PDF from HTML
    UI-->>User: Download PDF
```

## Data Flow: Project Report (NEW)

```mermaid
sequenceDiagram
    actor User as Manager/HR
    participant UI as Reports Page
    participant API as Reports API
    participant Service as Reports Service
    participant DB as MongoDB

    User->>UI: Toggle to "Project Report" mode
    UI->>UI: Show projects list
    User->>UI: Select Project
    UI->>API: getProjectReport(projectId)
    API->>Service: GET /get_project_report/:projectId
    Service->>DB: Query project details
    DB-->>Service: Return project
    Service->>DB: Query ALL tasks for project
    DB-->>Service: Return tasks
    Service->>DB: Query subtasks for tasks
    DB-->>Service: Return subtasks
    Service->>Service: Calculate metrics<br/>(overdue, completion, etc.)
    Service->>Service: Count unique staff members
    Service-->>API: ProjectReportResponse with metrics
    API-->>UI: ProjectReportResponse
    UI->>UI: Render project report
    User->>UI: Click Export PDF
    UI->>UI: Generate PDF from HTML
    UI-->>User: Download PDF
```

## Component Architecture

```mermaid
graph LR
    subgraph "Reports Page State"
        Mode["reportMode<br/>'user' | 'project'"]
        View["currentView<br/>'projects' | 'users' | 'report'"]
        SelProj["selectedProject"]
        SelUser["selectedUserId"]
        Tasks["tasks[]"]
        Metrics["metrics"]
    end

    subgraph "Report Rendering"
        UserReport["User Report View"]
        ProjectReport["Project Report View"]
    end

    Mode -->|"if 'user'"| UserReport
    Mode -->|"if 'project'"| ProjectReport
    
    SelProj --> UserReport
    SelProj --> ProjectReport
    SelUser --> UserReport
    Tasks --> UserReport
    Tasks --> ProjectReport
    Metrics --> UserReport
    Metrics --> ProjectReport

    style Mode fill:#ffe1e1
    style View fill:#e1ffe1
```

## Database Schema Reference

### Tasks Collection
```json
{
  "taskId": "TSK-ABC123",
  "project_id": "PRJ-123" or "project": "PRJ-123",
  "ownerId": "user_id",
  "creatorId": "user_id",
  "assigned_users": ["user_id1", "user_id2"],
  "status": "to_do|in_progress|done|blocked",
  "due_date": "DD-MM-YYYY",
  "is_recurring": false,
  "datetime_created": "ISO string",
  "title": "Task title",
  "description": "Task description",
  "priority": 1
}
```

### Subtasks Collection
```json
{
  "subtaskId": "SUB-XYZ789",
  "parentTaskId": "TSK-ABC123",
  "status": "to_do|in_progress|done|blocked",
  "title": "Subtask title",
  "due_date": "DD-MM-YYYY",
  "assigned_users": ["user_id1"]
}
```

### Projects Collection
```json
{
  "project_id": "PRJ-123",
  "name": "Project name",
  "description": "Project description",
  "owner_id": "user_id",
  "members": [
    {
      "user_id": "string",
      "user_name": "string",
      "role": "staff|manager"
    }
  ],
  "status": "active|completed|deleted"
}
```

## Metrics Calculation Logic

```mermaid
graph TD
    Tasks["All Project Tasks"] --> Total["Total Tasks<br/>=count(tasks)"]
    Tasks --> Completed["Completed Tasks<br/>=count(status='done')"]
    Tasks --> Overdue["Overdue Tasks<br/>=count(now>due_date AND status≠'done')"]
    Tasks --> Regular["Regular Tasks<br/>=count(is_recurring=false)"]
    Tasks --> Recurring["Recurring Tasks<br/>=count(is_recurring=true)"]
    
    Subtasks["All Subtasks"] --> SubTotal["Total Subtasks<br/>=count(subtasks)"]
    Subtasks --> SubComplete["Completed Subtasks<br/>=count(status='done')"]
    
    Total --> OverduePercent["Overdue %<br/>=(overdue/total)*100"]
    SubTotal --> SubRate["Subtask Rate<br/>=(completed/total)*100"]
    
    Project["Project Info"] --> Staff["Staff Count<br/>=unique(members+owners+assigned)"]

    style Total fill:#e3f2fd
    style Completed fill:#c8e6c9
    style Overdue fill:#ffcdd2
    style Staff fill:#fff9c4
```

## File Rename Mapping

```
OLD                                    NEW
==================================================
backend/export-report-user/            → backend/reports-service/
backend/export-report-user/reports.py  → backend/reports-service/reports.py
export-report-user-api (container)     → reports-service (container)
EXPORT_REPORT_USER_API_PORT            → REPORTS_SERVICE_PORT
```

## API Endpoints Summary

### Existing (User Report)
- **GET** `/get_user_report/<user_id>`
  - Query params: `project_id`, `start_date`, `end_date`
  - Returns: User's tasks + subtasks + count
  - Calculations: Done on frontend

### New (Project Report)
- **GET** `/get_project_report/<project_id>`
  - No query params needed
  - Returns: Project details + all tasks + subtasks + **pre-calculated metrics**
  - Key difference: Metrics calculated server-side for better performance

## Docker Service Configuration

```yaml
# Old
export-report-user-api:
  build: ./export-report-user
  container_name: export-report-user-api
  ports: ["5704:5704"]

# New
reports-service:
  build: ./reports-service
  container_name: reports-service
  ports: ["5704:5704"]
```

## Frontend Route Structure

```
/reports
  ├── Mode: User Report
  │   ├── Projects List
  │   ├── Select Project → Users List
  │   └── Select User → User Report View → Export PDF
  │
  └── Mode: Project Report
      ├── Projects List
      └── Select Project → Project Report View → Export PDF
```

## Error Handling Strategy

```mermaid
graph TD
    Request["API Request"] --> Check{Request Valid?}
    Check -->|Yes| Process["Process Request"]
    Check -->|No| Err400["400 Bad Request"]
    
    Process --> DBQuery{DB Query OK?}
    DBQuery -->|Yes| CalcMetrics["Calculate Metrics"]
    DBQuery -->|No| Err500["500 Internal Error"]
    
    CalcMetrics --> Format["Format Response"]
    Format --> Return["Return JSON"]
    
    Err400 --> Log["Log Error"]
    Err500 --> Log
    Log --> UserMsg["User-Friendly Message"]
    
    style Err400 fill:#ffcdd2
    style Err500 fill:#ffcdd2
    style Return fill:#c8e6c9
```

## Security Considerations

1. **Role-Based Access**
   - Frontend route protected by `ProtectedRoute` (Manager/HR only)
   - Backend should validate user role via JWT (future enhancement)

2. **Data Access**
   - Users can only see projects they have access to
   - Projects service already handles access control

3. **Input Validation**
   - Project IDs validated
   - SQL injection not applicable (MongoDB)
   - XSS protection via React (automatic escaping)

## Performance Considerations

1. **Database Queries**
   - Single query for all project tasks (efficient)
   - Batch query for subtasks
   - Consider indexing on `project_id` field

2. **Metrics Calculation**
   - Done server-side for project reports (reduces data transfer)
   - Client-side for user reports (maintains compatibility)

3. **PDF Generation**
   - Uses html-to-image + jsPDF (client-side)
   - No server-side PDF generation needed
   - Works offline once data loaded

## Testing Strategy

```mermaid
graph LR
    Unit["Unit Tests"] --> Integration["Integration Tests"]
    Integration --> E2E["End-to-End Tests"]
    
    Unit -->|"Backend"| BE["Test metrics<br/>calculation logic"]
    Unit -->|"Frontend"| FE["Test utility<br/>functions"]
    
    Integration --> API["Test API<br/>endpoints"]
    Integration --> Docker["Test Docker<br/>containers"]
    
    E2E --> Flow["Test complete<br/>user flows"]
    E2E --> PDF["Test PDF<br/>export"]
    
    style Unit fill:#e1f5fe
    style Integration fill:#fff9c4
    style E2E fill:#f3e5f5
```
