# Recurring Tasks Implementation Plan

## Overview
This document outlines the implementation of recurring tasks functionality in the backend task service. The feature allows tasks to automatically recreate themselves at specified intervals after completion.

## Requirements Summary

### Core Behavior
1. User creates a task with a recurrence interval (e.g., 5 days)
2. When task is marked as "done" → new task is automatically created with due_date = completion_date + interval
3. Works whether completed early or late
4. Deleting a recurring task instance stops the series (no future instances)
5. Recurrence interval cannot be edited after creation
6. Tasks recur indefinitely until manually stopped (deleted or not completed)

### Status Flow
- Task completion status: `done`
- Initial status for new tasks: `to_do`
- Existing statuses: `to_do`, `in_progress`, `done`, `blocked`

## Database Schema Changes

### New Fields for Tasks Collection

Add these optional fields to the task document:

```python
{
    # Existing fields...
    "taskId": "TSK-ABC123",
    "title": "Weekly Report",
    "description": "Submit weekly report",
    # ... other existing fields ...
    
    # New recurring task fields:
    "is_recurring": False,              # Boolean: Is this a recurring task?
    "recurrence_interval_days": None,   # Integer: Days between recurrences (null if not recurring)
    "recurring_series_id": None,        # String: Unique ID for the entire series
    "recurring_parent_id": None         # String: taskId of the immediate previous task in series
}
```

### Field Descriptions

- **`is_recurring`**: `Boolean`
  - `True` if this task is part of a recurring series
  - `False` or absent for regular tasks
  - Used as a quick flag to check if recurrence logic should apply

- **`recurrence_interval_days`**: `Integer` or `None`
  - Number of days to wait before next recurrence
  - Must be positive (>= 1)
  - `None` for non-recurring tasks
  - Cannot be edited after creation

- **`recurring_series_id`**: `String` or `None`
  - Unique identifier for the entire recurring task series
  - Same value for all tasks in the same series
  - Format: `REC-{uuid}` (e.g., "REC-A1B2C3")
  - Generated once when the original recurring task is created
  - Used to query all tasks in a series

- **`recurring_parent_id`**: `String` or `None`
  - The `taskId` of the immediately previous task in the series
  - `None` for the first task in a series
  - Used to track the chain of recurring tasks
  - Useful for debugging and history tracking

### Example Documents

**Original recurring task:**
```json
{
    "taskId": "TSK-ABC001",
    "title": "Daily Standup Notes",
    "status": "done",
    "due_date": "2025-10-01",
    "is_recurring": true,
    "recurrence_interval_days": 1,
    "recurring_series_id": "REC-XYZ789",
    "recurring_parent_id": null
}
```

**First recurrence (auto-created after completion):**
```json
{
    "taskId": "TSK-ABC002",
    "title": "Daily Standup Notes",
    "status": "to_do",
    "due_date": "2025-10-02",
    "is_recurring": true,
    "recurrence_interval_days": 1,
    "recurring_series_id": "REC-XYZ789",
    "recurring_parent_id": "TSK-ABC001"
}
```

## Implementation Details

### 1. Modify `/add_task` Endpoint

**Location:** `backend/tasks/tasks.py` - `add_task()` function

**Changes:**
1. Add optional fields to `required_fields` validation (make them optional)
2. Set default values for recurring fields
3. Generate `recurring_series_id` if `is_recurring=True`

**Validation Rules:**
- If `is_recurring=True`:
  - `recurrence_interval_days` must be provided
  - `recurrence_interval_days` must be an integer >= 1
- If `is_recurring=False` or not provided:
  - `recurrence_interval_days` should be ignored/set to None
  - `recurring_series_id` should be None
  - `recurring_parent_id` should be None

**Pseudo-code:**
```python
def add_task():
    data = request.get_json()
    
    # Existing validation...
    
    # Handle recurring task fields
    is_recurring = data.get('is_recurring', False)
    recurrence_interval_days = data.get('recurrence_interval_days')
    
    if is_recurring:
        # Validate interval
        if not recurrence_interval_days or recurrence_interval_days < 1:
            return error("recurrence_interval_days must be >= 1")
        
        # Generate series ID for new recurring task
        data['recurring_series_id'] = f"REC-{uuid.uuid4().hex[:8].upper()}"
        data['recurring_parent_id'] = None
        data['is_recurring'] = True
        data['recurrence_interval_days'] = int(recurrence_interval_days)
    else:
        # Ensure recurring fields are None for non-recurring tasks
        data['is_recurring'] = False
        data['recurrence_interval_days'] = None
        data['recurring_series_id'] = None
        data['recurring_parent_id'] = None
    
    # Continue with existing logic...
```

### 2. Modify `/update_task_status` Endpoint

**Location:** `backend/tasks/tasks.py` - `update_task_status()` function

**Changes:**
1. After updating status to "done", check if task is recurring
2. If yes, create the next recurring task instance
3. Emit socket event for new task creation

**Pseudo-code:**
```python
def update_task_status():
    data = request.get_json()
    # Existing validation...
    
    # Get the task before updating
    task = tasks.find_one(query)
    
    # Update status (existing logic)
    result = tasks.update_one(query, {"$set": {"status": data['status']}})
    
    # NEW: Check if we need to create next recurring task
    if data['status'] == 'done' and task and task.get('is_recurring'):
        create_next_recurring_task(task)
    
    # Emit socket event (existing)
    socketio.emit("task_moved", {...})
    
    return success response
```

### 3. Create Helper Function: `create_next_recurring_task()`

**Location:** `backend/recurring_tasks/recurring_helper.py` - new file

**Purpose:** Generate the next instance of a recurring task

**Logic:**
```python
def create_next_recurring_task(completed_task, tasks_collection, socketio):
    """
    Create the next instance of a recurring task after the current one is completed.
    
    Args:
        completed_task: The task document that was just marked as done
        tasks_collection: MongoDB collection for tasks
        socketio: SocketIO instance for emitting events
    """
    # Calculate new due date
    from datetime import datetime, timedelta
    import uuid
    
    interval_days = completed_task.get('recurrence_interval_days')
    if not interval_days:
        return  # Safety check
    
    # New due date = today + interval
    new_due_date = (datetime.now() + timedelta(days=interval_days)).isoformat()
    
    # Generate new task ID
    def generate_task_id():
        return f"TSK-{uuid.uuid4().hex[:6].upper()}"
    
    # Create new task with same properties
    new_task = {
        'taskId': generate_task_id(),  # New unique ID
        'creatorId': completed_task['creatorId'],
        'ownerId': completed_task['ownerId'],
        'title': completed_task['title'],
        'description': completed_task['description'],
        'priority': completed_task['priority'],
        'assigned_users': completed_task['assigned_users'],
        'tags': completed_task['tags'],
        'project': completed_task['project'],
        
        # New task starts fresh
        'status': 'to_do',
        'due_date': new_due_date,
        'datetime_created': datetime.now().isoformat(),
        
        # Recurring fields
        'is_recurring': True,
        'recurrence_interval_days': interval_days,
        'recurring_series_id': completed_task['recurring_series_id'],
        'recurring_parent_id': completed_task['taskId']  # Link to completed task
    }
    
    # Insert new task
    result = tasks_collection.insert_one(new_task)
    
    # Emit socket event
    emit_data = new_task.copy()
    emit_data['_id'] = str(result.inserted_id)
    socketio.emit("task_created", emit_data)
    
    print(f"✅ Created recurring task {new_task['taskId']} from {completed_task['taskId']}", flush=True)
    
    return new_task
```

### 4. Modify `/delete_task` Endpoint

**Location:** `backend/tasks/tasks.py` - `delete_task()` function

**Changes:**
- No changes needed!
- When a recurring task is deleted, it simply stops the chain
- The deleted task won't be completed, so no next instance is created
- This naturally implements the "delete stops the series" behavior

**Current logic is sufficient:**
```python
def delete_task(taskId):
    # Existing logic works perfectly
    result = tasks.delete_one({'taskId': taskId})
    # When this task is deleted, it can't be completed,
    # so the recurring chain naturally stops
```

### 5. Update `/update_task_details` Endpoint (Optional Enhancement)

**Location:** `backend/tasks/tasks.py` - `update_task_details()` function

**Changes:**
- Prevent editing of recurring fields after creation
- Add validation to block updates to: `is_recurring`, `recurrence_interval_days`, `recurring_series_id`, `recurring_parent_id`

**Pseudo-code:**
```python
def update_task_details():
    # Existing validation...
    
    # Block editing of recurring fields
    blocked_fields = ['is_recurring', 'recurrence_interval_days', 
                      'recurring_series_id', 'recurring_parent_id']
    
    for field in blocked_fields:
        if field in data:
            return error(f"Cannot modify {field} after task creation")
    
    # Continue with existing logic...
```

## API Changes Summary

### Modified Endpoints

#### POST `/add_task`
**New Optional Fields in Request Body:**
```json
{
    "is_recurring": true,              // Optional, default: false
    "recurrence_interval_days": 5      // Required if is_recurring=true
}
```

**Response:** Same as before (returns taskId)

#### PUT `/update_task_status`
**Behavior Change:**
- When status changes to "done" and task is recurring → automatically creates next task instance
- Emits "task_created" socket event for the new task

**Request/Response:** Same as before

#### DELETE `/delete_task/<taskId>`
**Behavior:**
- Deleting a recurring task stops the series (no changes to endpoint needed)

**Request/Response:** Same as before

### Socket Events

**New Event Emitted:**
- `task_created` - Emitted when a new recurring task instance is created
  - Payload: Full task object
  - Listeners should add the new task to their UI

## Testing Scenarios

### Scenario 1: Create and Complete Recurring Task
1. Create task with `is_recurring=true`, `recurrence_interval_days=5`
2. Mark task as "done"
3. Verify new task created with:
   - New taskId
   - due_date = today + 5 days
   - status = "to_do"
   - Same title, description, etc.
   - recurring_parent_id = original taskId

### Scenario 2: Complete Task Late
1. Create recurring task due in 2 days
2. Wait 5 days
3. Mark as "done"
4. Verify new task has due_date = today + interval (not original_due + interval)

### Scenario 3: Delete Recurring Task
1. Create recurring task
2. Delete it
3. Verify task is deleted
4. Verify no new tasks are created

### Scenario 4: Multiple Completions
1. Create recurring task with 1-day interval
2. Complete it → task A
3. Complete task A → task B
4. Complete task B → task C
5. Verify all tasks linked properly via recurring_parent_id

### Scenario 5: Non-Recurring Tasks Unaffected
1. Create regular task (is_recurring=false)
2. Complete it
3. Verify no new task is created

## Migration Notes

**Existing Tasks:**
- All existing tasks in database will not have the new fields
- MongoDB handles missing fields gracefully (returns null/undefined)
- The `is_recurring` check will be falsy for existing tasks
- No data migration needed - backwards compatible

**Default Values:**
```python
is_recurring = task.get('is_recurring', False)  # Safe default
```

## Error Handling

### Validation Errors
- `is_recurring=true` but `recurrence_interval_days` missing → 400 error
- `recurrence_interval_days < 1` → 400 error
- Attempting to edit recurring fields → 400 error

### Edge Cases
- Task deleted before completion → No next task (expected behavior)
- Task blocked/in_progress → No next task until marked "done"
- Original task edited (title, etc.) → Changes don't affect existing future instances

## Future Enhancements (Out of Scope)

These are NOT part of the current implementation:
- ❌ Editing recurrence interval
- ❌ Pausing recurring tasks
- ❌ Maximum recurrence limit
- ❌ Complex recurrence patterns (weekly, monthly)
- ❌ Bulk operations on series
- ❌ Showing recurring task history in UI

## Implementation Checklist

- [ ] Create `backend/recurring_tasks/` folder
- [ ] Create `recurring_helper.py` with helper function
- [ ] Update `/add_task` endpoint with recurring validation
- [ ] Modify `/update_task_status` to trigger recurrence
- [ ] Add validation to prevent editing recurring fields
- [ ] Test all scenarios
- [ ] Update API documentation
- [ ] Update frontend to support new fields

## Code Files to Modify

1. **`backend/recurring_tasks/recurring_helper.py`** (NEW)
   - `create_next_recurring_task()` function

2. **`backend/tasks/tasks.py`**
   - Import recurring_helper
   - `add_task()` function
   - `update_task_status()` function
   - Optional: `update_task_details()` validation

Total estimated changes: ~100 lines of code