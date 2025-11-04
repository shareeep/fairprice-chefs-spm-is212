# Recurring Tasks Module

This module contains the implementation plan and helper functions for the recurring tasks feature.

## Overview

The recurring tasks feature allows tasks to automatically recreate themselves at specified intervals after completion. When a user marks a recurring task as "done", a new task is automatically created with the same properties but with a new due date calculated based on the recurrence interval.

## Documentation

- **[RECURRING_TASKS_PLAN.md](./RECURRING_TASKS_PLAN.md)** - Detailed implementation plan including:
  - Requirements and specifications
  - Database schema changes
  - API endpoint modifications
  - Testing scenarios
  - Implementation checklist

- **[RECURRING_TASKS_FLOW.md](./RECURRING_TASKS_FLOW.md)** - Visual diagrams showing:
  - Task creation flow
  - Task completion flow
  - Data relationships
  - System component interactions
  - State machines

## Key Concepts

### Core Behavior
1. User creates a task with `is_recurring=true` and a `recurrence_interval_days` value
2. When the task is marked as "done", a new task is automatically created
3. New task due date = completion date + interval days
4. Works whether completed early or late
5. Deleting a recurring task stops the entire series

### Database Fields

All tasks in MongoDB can have these optional fields:

```javascript
{
  "is_recurring": false,              // Boolean - Is this a recurring task?
  "recurrence_interval_days": null,   // Integer - Days between recurrences
  "recurring_series_id": null,        // String - Unique ID for the entire series
  "recurring_parent_id": null         // String - taskId of previous task in series
}
```

### File Structure

```
backend/recurring_tasks/
├── README.md                      # This file
├── RECURRING_TASKS_PLAN.md        # Implementation plan
├── RECURRING_TASKS_FLOW.md        # Visual diagrams
├── STANDALONE_ARCHITECTURE.md     # Standalone architecture design
├── recurring_service.py           # Recurring task service implementation
├── test_recurring_tasks.py       # Test script for recurring tasks
└── __init__.py                   # Module initialization
```

## Implementation Status

The recurring tasks feature has been **fully implemented** as a standalone module that integrates with the existing task service.

## Testing the Implementation

A test script has been created at [`test_recurring_tasks.py`](test_recurring_tasks.py) to verify the functionality:

1. Creates a recurring task
2. Marks it as done
3. Verifies that a new task is automatically created

To run the test:
```bash
# From the backend/recurring_tasks directory
python test_recurring_tasks.py
```

## Next Steps
Add ENABLE_RECURRING_TASKS=true in .env
1. ✅ Create `recurring_service.py` with the recurring task functionality
2. ✅ Modify `backend/tasks/tasks.py` to integrate recurring task logic
3. 🔄 Test the implementation with various scenarios (see below)
4. Update frontend to support recurring task fields (future work)

## Testing

To test the implementation, you can use the test script at [`test_recurring_tasks.py`](test_recurring_tasks.py).

## Usage Example

### Creating a Recurring Task

```bash
POST /add_task
{
  "title": "Daily Standup",
  "description": "Attend daily standup meeting",
  "priority": "high",
  "due_date": "2025-10-05",
  "is_recurring": true,
  "recurrence_interval_days": 1,
  # ... other required fields
}
```

### What Happens When Completed

1. User marks task as "done" on Oct 5
2. System creates new task automatically:
   - New taskId: `TSK-XYZ123`
   - Due date: Oct 6 (today + 1 day)
   - Status: `to_do`
   - Same title, description, priority, etc.
   - Linked to original task via `recurring_parent_id`

### Stopping the Series

Simply delete any task in the series - no new tasks will be created after that point.

## Questions?

Refer to the detailed documentation files in this folder, or check the main implementation in `backend/tasks/tasks.py` once complete.
---
## Environment Variables

- ENABLE_RECURRING_TASKS
  - Default: true
  - Description: Feature flag to enable/disable the recurring tasks service logic at runtime.
- APP_TIMEZONE
  - Default: Asia/Singapore
  - Description: Timezone used when calculating next due date for generated instances.

These are read in [`recurring_service.py`](backend/recurring_tasks/recurring_service.py) at service initialization.

## Public Python API (from the standalone service)

Use these methods if you integrate from within the Tasks service (or any Python service that manages tasks):

- [RecurringTaskService](backend/recurring_tasks/recurring_service.py:17)
  - [RecurringTaskService.__init__()](backend/recurring_tasks/recurring_service.py:25)
  - [RecurringTaskService.is_enabled()](backend/recurring_tasks/recurring_service.py:37)
  - [RecurringTaskService.should_create_next_task()](backend/recurring_tasks/recurring_service.py:41)
  - [RecurringTaskService.create_next_task()](backend/recurring_tasks/recurring_service.py:60)
  - [RecurringTaskService.validate_recurring_fields()](backend/recurring_tasks/recurring_service.py:165)
  - [RecurringTaskService.prepare_recurring_fields()](backend/recurring_tasks/recurring_service.py:193)
- Module-level helpers
  - [initialize_recurring_service()](backend/recurring_tasks/recurring_service.py:243)
  - [get_recurring_service()](backend/recurring_tasks/recurring_service.py:238)

Key behaviors:
- Validation:
  - [RecurringTaskService.validate_recurring_fields()](backend/recurring_tasks/recurring_service.py:165) enforces presence and type of recurrence_interval_days when is_recurring=true.
- Normalization:
  - [RecurringTaskService.prepare_recurring_fields()](backend/recurring_tasks/recurring_service.py:193) adds/normalizes fields and generates a series ID for new tasks.
- Instance creation:
  - [RecurringTaskService.create_next_task()](backend/recurring_tasks/recurring_service.py:60) clones key fields, computes next due date in APP_TIMEZONE, inserts task, and emits task_created via Socket.IO.

## Integration with the Tasks Service

Use this sequence to integrate with the existing task lifecycle (within `backend/tasks/tasks.py`):

1) On task creation (POST /add_task):
- Call [RecurringTaskService.validate_recurring_fields()](backend/recurring_tasks/recurring_service.py:165).
- If valid, merge the result of [RecurringTaskService.prepare_recurring_fields()](backend/recurring_tasks/recurring_service.py:193) into the new task document before insert (is_new_task=True).

2) On task status update to "done" (PUT /update_task_status):
- After the task is updated to done, load the saved task document and call [RecurringTaskService.should_create_next_task()](backend/recurring_tasks/recurring_service.py:41).
- If True, call [RecurringTaskService.create_next_task()](backend/recurring_tasks/recurring_service.py:60). Errors here are logged and do not break the main flow.

3) Socket events:
- New instances emit the same event as standard task creation via [RecurringTaskService._emit_task_created_event()](backend/recurring_tasks/recurring_service.py:149) for real-time updates.

## Data Model (recap)

Tasks in MongoDB may include:

```javascript
{
  "is_recurring": false,              // Boolean
  "recurrence_interval_days": null,   // Integer >= 1
  "recurring_series_id": null,        // String e.g. "REC-ABCD1234"
  "recurring_parent_id": null         // String taskId of previous instance
}
```

- New (generated) instances:
  - status = "to_do"
  - due_date = now (in APP_TIMEZONE) + interval days (formatted as DD-MM-YYYY)
  - recurring_parent_id = completed taskId
  - recurring_series_id carried forward from the series

## Sequence Flows

Creation (new recurring task)

```mermaid
sequenceDiagram
  participant Client
  participant TasksAPI
  participant RecurringSvc
  participant Mongo

  Client->>TasksAPI: POST /add_task { is_recurring, recurrence_interval_days, ... }
  TasksAPI->>RecurringSvc: validate_recurring_fields()
  RecurringSvc-->>TasksAPI: valid/err
  TasksAPI->>RecurringSvc: prepare_recurring_fields(is_new_task=true)
  RecurringSvc-->>TasksAPI: normalized fields + generated series id
  TasksAPI->>Mongo: insertOne(task + recurring fields)
  Mongo-->>TasksAPI: insertedId
  TasksAPI-->>Client: 200 Created
```

Completion (generate next instance)

```mermaid
sequenceDiagram
  participant Client
  participant TasksAPI
  participant RecurringSvc
  participant Mongo
  participant SocketIO

  Client->>TasksAPI: PUT /update_task_status { taskId, status="done" }
  TasksAPI->>Mongo: updateOne(status="done")
  Mongo-->>TasksAPI: updated doc (completed_task)
  TasksAPI->>RecurringSvc: should_create_next_task(completed_task)
  RecurringSvc-->>TasksAPI: true/false
  alt true
    TasksAPI->>RecurringSvc: create_next_task(completed_task)
    RecurringSvc->>Mongo: insertOne(new_task)
    Mongo-->>RecurringSvc: insertedId
    RecurringSvc->>SocketIO: emit("task_created", new_task)
    RecurringSvc-->>TasksAPI: new_task
  end
  TasksAPI-->>Client: 200 OK
```

## Testing & Verification

- Unit coverage for the recurring service is provided in:
  - [`test_recurring_service_unit.py`](backend/recurring_tasks/test_recurring_service_unit.py)
  - [`test_recurring_tasks.py`](backend/recurring_tasks/test_recurring_tasks.py)

Recommendations:
- Test with ENABLE_RECURRING_TASKS=true and false to confirm feature flag behavior.
- Validate due date rollover across month/year boundaries and DST transitions; set APP_TIMEZONE explicitly when testing.

## Configuration Tips

- For production, set APP_TIMEZONE to your primary operations timezone (e.g., "Asia/Singapore").
- Ensure the same Socket.IO instance is injected so generated tasks broadcast consistently with manual creations.
- Safeguard against duplicate generation by only invoking [RecurringTaskService.create_next_task()](backend/recurring_tasks/recurring_service.py:60) after a successful transition to "done".

## Backward Compatibility

- Non-recurring tasks are unaffected; [RecurringTaskService.prepare_recurring_fields()](backend/recurring_tasks/recurring_service.py:193) returns a normalized non-recurring field set when is_recurring=false.
- Existing tasks without recurring fields continue to function normally.