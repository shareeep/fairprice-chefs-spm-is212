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