# Reports Service (backend/reports-service/reports.py)

This document describes the HTTP routes provided by the Reports service. It aggregates tasks, subtasks, projects, and timesheets to produce user and project reports, plus hours summaries. Main module: [`reports.py`](backend/reports-service/reports.py)

Overview

- Purpose: Reporting across tasks, projects, and timesheets.
- Tech: Flask + Flask-CORS; MongoDB via shared connection.
- Related files: [`connection.py`](backend/reports-service/connection.py), [`QUICK_START_GUIDE.md`](backend/reports-service/QUICK_START_GUIDE.md), [`PROJECT_REPORT_ARCHITECTURE.md`](backend/reports-service/PROJECT_REPORT_ARCHITECTURE.md)

Service Port and Run Modes

- Development: python reports.py (default port 5704)
- Production: Gunicorn entrypoint; see Dockerfile.

Authentication and CORS

- No authentication enforced by this service (open endpoints).
- CORS: origins include http://localhost:5173, http://localhost:3000, and *.

Data Stores

- Collections used: tasks, subtasks, projects, timesheets.
- The service is resilient to missing collections; certain metrics default to None/0 when unavailable.

Environment Variables

- MONGODB_URI, MONGODB_DB, etc., via [`connection.py`](backend/reports-service/connection.py).

Routes

- GET /health
  - Purpose: Service health.
  - Implementation: [`health_check()`](backend/reports-service/reports.py:204)
  - Response: 200 { "status": "healthy", "service": "reports-service" }

- GET /get_user_report/<user_id>
  - Purpose: Raw data required to build a user's task report (tasks + subtasks).
  - Implementation: [`get_user_report(user_id)`](backend/reports-service/reports.py:209)
  - Path params: user_id (string).
  - Query params:
    - project_id: filter by project id (exact match; supports project or project_id fields).
    - start_date, end_date: ISO 8601 or DD-MM-YYYY; applied to tasks.datetime_created.
  - Response: 200 { user_id, count, tasks: [...], subtasks: { "<taskId>": [...] } }.
  - Errors: 500 on query errors.

- GET /get_project_report/<project_id>
  - Purpose: Comprehensive project report (project details, tasks, subtasks, metrics, staff_ids).
  - Implementation: [`get_project_report(project_id)`](backend/reports-service/reports.py:278)
  - Path params: project_id (string).
  - Metrics returned:
    - total_tasks, completed_tasks
    - overdue_tasks, overdue_percentage
    - total_subtasks, completed_subtasks, subtask_completion_rate
    - regular_tasks_count, recurring_tasks_count
    - time_taken_hours (from timesheets aggregation; may be None)
  - Response: 200 { project_id, project_name, staff_count, staff_ids, tasks, subtasks, metrics }.
  - Errors: 500 on query errors.

- GET /hours/departments
  - Purpose: List distinct departments present in timesheets.
  - Implementation: [`list_departments()`](backend/reports-service/reports.py:337)
  - Response: 200 { departments: [ ... ] }.

- GET /hours/project/<project_id>
  - Purpose: Total hours and per-user contributions for a project.
  - Implementation: [`get_project_hours(project_id)`](backend/reports-service/reports.py:348)
  - Response: 200 { project_id, project_name, total_hours, user_contributions: [{ user_id, hours }] }.
  - Errors: 400 if project_id missing, 500 if timesheets not available or query fails.

- GET /hours/department/<department>
  - Purpose: Total hours by department; includes project breakdown and user contributions.
  - Implementation: [`get_department_hours(department)`](backend/reports-service/reports.py:388)
  - Response: 200 { department, total_hours, project_breakdown: [{ project_id, project_name, hours }], user_contributions: [{ user_id, hours }] }.
  - Errors: 400 if missing department, 500 if timesheets not available or query fails.

Notes

- Date parsing accepts ISO 8601 or DD-MM-YYYY. Helpers: [`_parse_date_input`](backend/reports-service/reports.py:32), [`_parse_due_date_ddmmyyyy`](backend/reports-service/reports.py:60).
- Project name resolution is tolerant to seed variations: [`_resolve_project_name`](backend/reports-service/reports.py:187).
- Staff IDs include project members, owner, task owners/creators/assignees: [`_get_unique_staff_ids`](backend/reports-service/reports.py:71).
- Overdue tasks computed by comparing due_date (DD-MM-YYYY) to now for tasks not "done".
- Timesheet hours use aggregation and may be None on failure: [`_calculate_project_metrics`](backend/reports-service/reports.py:103).

Example Requests

```bash
# Health
curl -s http://localhost:5704/health

# User report (filter by project and date range)
curl -s "http://localhost:5704/get_user_report/U123?project_id=PRJ-XYZ&start_date=2025-01-01&end_date=2025-01-31"

# Project report
curl -s http://localhost:5704/get_project_report/PRJ-XYZ

# Hours by project
curl -s http://localhost:5704/hours/project/PRJ-XYZ

# Hours by department (case-insensitive exact match)
curl -s http://localhost:5704/hours/department/Engineering

# List departments
curl -s http://localhost:5704/hours/departments
```

Internal Helpers (reference)

- [`_parse_date_input`](backend/reports-service/reports.py:32): Accepts ISO/ DD-MM-YYYY, returns ISO string or None.
- [`_parse_due_date_ddmmyyyy`](backend/reports-service/reports.py:60): Parses "DD-MM-YYYY" to datetime.
- [`_calculate_project_metrics`](backend/reports-service/reports.py:103): Computes metrics and timesheet hours.
- [`_resolve_project_name`](backend/reports-service/reports.py:187): Looks up project display name safely.

Changelog and Plans

- See [`IMPLEMENTATION_SUMMARY.md`](backend/reports-service/IMPLEMENTATION_SUMMARY.md) and [`PROJECT_REPORT_IMPLEMENTATION_PLAN.md`](backend/reports-service/PROJECT_REPORT_IMPLEMENTATION_PLAN.md).