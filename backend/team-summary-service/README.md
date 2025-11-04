
# Team Summary Service (backend/team-summary-service/app.py)

This document describes the HTTP routes and background jobs provided by the Team Summary service. It periodically generates weekly/monthly team snapshots from tasks and projects and exposes endpoints to list and fetch those snapshots. Main module: [app.py](backend/team-summary-service/app.py)

Overview

- Purpose: Generate and serve team progress summaries by period (weekly, monthly).
- Tech: Flask + Flask-CORS, APScheduler (cron), MongoDB.
- Collections: tasks, projects, team_reports (unified).

Service Port and Scheduler

- Port: TEAM_SUMMARY_PORT (default 5712).
- Schedules (Asia/Singapore):
  - Weekly job: Friday 18:00 SGT -> [run_weekly_job()](backend/team-summary-service/app.py:334)
  - Monthly job: Last day 18:00 SGT -> [run_monthly_job()](backend/team-summary-service/app.py:338)
- Cron registration and start: [scheduler.add_job … start](backend/team-summary-service/app.py:438)

Authentication and CORS

- Endpoints are open; CORS enabled.

Environment Variables

- TEAM_SUMMARY_PORT: HTTP port (default 5712).
- USERS_SERVICE_URL: optional base URL for users directory (overridden by defaults).
- TEAM_REPORTS_DROP_LEGACY_COLLECTIONS: if "true"/"1"/"yes", drop legacy per-period collections after upsert.

Key Components

- Users directory discovery and fallback: [fetch_hr_directory()](backend/team-summary-service/app.py:58)
- Slugging, periods, priority normalization:
  - [slugify()](backend/team-summary-service/app.py:45)
  - [build_period()](backend/team-summary-service/app.py:89)
  - [normalize_priority()](backend/team-summary-service/app.py:73)
- Data collection and transforms:
  - [collect_team_tasks()](backend/team-summary-service/app.py:105)
  - [project_name_lookup()](backend/team-summary-service/app.py:120)
  - [compute_metrics()](backend/team-summary-service/app.py:146)
  - [build_task_payload()](backend/team-summary-service/app.py:173)
  - [build_projects()](backend/team-summary-service/app.py:199)
- Snapshot persistence:
  - [store_snapshot()](backend/team-summary-service/app.py:232)
- Generation orchestration:
  - [generate_reports()](backend/team-summary-service/app.py:277)

Routes

- GET /health
  - Purpose: Health check.
  - Implementation: [health()](backend/team-summary-service/app.py:342)
  - Response: 200 { "status": "ok", "service": "team-summary-service" }

- GET /team-reports
  - Purpose: List available team snapshots.
  - Implementation: [list_reports()](backend/team-summary-service/app.py:347)
  - Query params:
    - team: filter by team name (exact match).
    - periodType: "weekly" | "monthly".
  - Response: 200 array of { team, teamSlug, periodType, periodStart, periodEnd, generatedAt, collection }
    - collection is the document _id string to use with GET /team-reports/<id>.

- GET /team-reports/<report_ref>
  - Purpose: Fetch a snapshot by reference.
  - Implementation: [get_report(report_ref)](backend/team-summary-service/app.py:391)
  - Behavior:
    - Try _id as ObjectId in team_reports.
    - Fallback: _id as string.
    - Legacy fallback: treat report_ref as a collection name and fetch first doc.
  - Errors: 400 if missing ref, 404 if not found.

- POST /team-reports/run
  - Purpose: Trigger report generation on demand.
  - Implementation: [trigger_report_generation()](backend/team-summary-service/app.py:427)
  - Body: { "periodType": "weekly" | "monthly" }
  - Response: 200 { "status": "ok", "periodType": "<value>" }
  - Errors: 400 if invalid periodType.

Storage Model

- Unified collection: team_reports (unique per teamSlug + periodType + period.startDate).
  - Index ensured at startup: unique constraint on (teamSlug, periodType, period.startDate).
- Document shape (representative):

```json
{
  "team": "Alpha",
  "teamSlug": "alpha",
  "periodType": "weekly",
  "period": {
    "periodType": "weekly",
    "startDate": "2025-01-01T00:00:00Z",
    "endDate": "2025-01-07T00:00:00Z",
    "generatedOn": "2025-01-08T10:00:00Z"
  },
  "metrics": {
    "totalTasks": 42,
    "completedTasks": 30,
    "completionRate": 71.43,
    "averageCompletedPriority": 2.5
  },
  "projects": [
    {
      "projectId": "PRJ-XYZ",
      "projectName": "Project XYZ",
      "tasks": [
        {
          "taskId": "TSK-123456",
          "title": "Implement X",
          "status": "done",
          "priority": "high",
          "dueDate": "12-10-2025",
          "ownerId": "U1",
          "ownerName": "User One",
          "creatorId": "U2",
          "creatorName": "User Two",
          "assignedUsers": [{ "userId": "U3", "displayName": "User Three" }]
        }
      ]
    }
  ],
  "createdAt": "2025-01-08T10:00:00Z",
  "updatedAt": "2025-01-08T10:00:00Z"
}
```

Generation Flow (Mermaid)

```mermaid
flowchart TD
  A[fetch_hr_directory] --> B[Group by team]
  B --> C[collect_team_tasks(userIds)]
  C --> D[Filter out Personal Tasks]
  D --> E[compute_metrics]
  D --> F[build_projects]
  E --> G[store_snapshot (upsert)]
  F --> G
```

Notes and Edge Cases

- Personal projects named "Personal Tasks" are excluded from team snapshots.
- Team name fallback: blank/invalid -> "Unassigned", then slugified.
- Project IDs accepted from both "project" and "projectId" fields; lookup resolves display names flexibly.
- Legacy cleanup of per-period collections is optional and failure-tolerant.

Example Requests

```bash
# Health
curl -s http://localhost:5712/health

# List latest weekly snapshots
curl -s "http://localhost:5712/team-reports?periodType=weekly"

# Fetch a specific report by ID
curl -s http://localhost:5712/team-reports/656565656565656565656565

# Trigger monthly generation
curl -s -X POST http://localhost:5712/team-reports/run \
  -H "Content-Type: application/json" \
  -d '{"periodType":"monthly"}'
```

Related Functions (for reference)

- Index creation (unique key): ensured before scheduler start in [team_reports_collection.create_index](backend/team-summary-service/app.py:25)
- Scheduler jobs registration: [scheduler.add_job](backend/team-summary-service/app.py:438)
- Orchestrator: [generate