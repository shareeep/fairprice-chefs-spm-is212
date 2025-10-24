# Timesheet Service

A microservice for tracking hours spent on projects by team members.

## Quick Overview

**Purpose**: Allow staff members to log and update hours spent on each project they're part of.

**Key Features**:
- ✅ One timesheet record per user per project
- ✅ Update hours at any time (overwrites previous value)
- ✅ Automatically captures department/team from user profile
- ✅ JWT authentication with role-based access
- ✅ Simple REST API

## Documentation

- **[TIMESHEET_DESIGN.md](./TIMESHEET_DESIGN.md)** - Complete technical design with schema, API endpoints, data flow
- **[IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md)** - Step-by-step implementation checklist

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/timesheets` | Get user's timesheets with project details |
| GET | `/api/timesheets/project/:id` | Get specific project timesheet |
| POST | `/api/timesheets` | Create or update timesheet (upsert) |
| GET | `/api/timesheets/all` | Get all timesheets (HR/Manager only) |
| GET | `/health` | Service health check |

## Schema

```javascript
{
  user_id: String,        // User who logged hours
  project_id: String,     // Project reference
  hours: Number,          // Total hours (can be decimal)
  department: String,     // From user profile
  team: String,          // From user profile
  created_date: Date,
  updated_date: Date
}
```

## Example Request

```bash
# Create/update timesheet
curl -X POST http://localhost:5705/api/timesheets \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "project_id": "PRJ-ABC123",
    "hours": 15.5
  }'
```

## Setup

1. Install dependencies: `pip install -r requirements.txt`
2. Set environment variables (see backend/.env)
3. Run: `python timesheet.py`
4. Or use Docker: `docker-compose up timesheet-service`

## Port

Default: **5705** (configurable via `TIMESHEET_SERVICE_PORT`)

## Dependencies

- Flask
- Flask-CORS
- pymongo
- python-dotenv
- requests (for users service integration)

## User Story

> **As a staff member**, I want to log the hours I spent on each project, so that accurate time tracking data is available for project and department reporting.

## Acceptance Criteria

- [x] Field where staff can input hours for all projects user is in
- [x] System allows updating hours at any time
- [x] System stores: user_id, project_id, department, team
- [x] From timesheet page, click project to enter hours

## Status

📋 **Planning Complete** - Ready for implementation

Next: Switch to Code mode to begin building the service.