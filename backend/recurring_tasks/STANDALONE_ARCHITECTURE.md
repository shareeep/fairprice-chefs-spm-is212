# Standalone Recurring Tasks Architecture

## Design Philosophy

**Goal:** Create a decoupled, standalone recurring tasks module that:
- ✅ Doesn't break existing task functionality
- ✅ Reuses existing task creation logic (no code duplication)
- ✅ Can be easily disabled via feature flag
- ✅ Fails gracefully without affecting main flow
- ✅ Has minimal touchpoints with existing code

## System Understanding

### Current Architecture
```
backend/
├── tasks/
│   ├── tasks.py              # Main task service (Flask)
│   ├── connection.py         # MongoDB connection
│   └── Dockerfile
├── projects/                 # Separate service
├── auth/                     # Separate service
└── users/                    # Separate service
```

### Technology Stack
- **Database:** MongoDB (shared across services)
- **Framework:** Flask with SocketIO
- **Deployment:** Docker containers
- **Communication:** REST APIs + WebSocket events

## New Standalone Module

### File Structure
```
backend/recurring_tasks/
├── README.md                           # Documentation
├── RECURRING_TASKS_PLAN.md             # Original implementation plan
├── RECURRING_TASKS_FLOW.md             # Visual diagrams
├── STANDALONE_ARCHITECTURE.md          # This file
├── recurring_service.py                # Core standalone logic (NEW)
└── __init__.py                         # Module init (NEW)
```

## Architecture Design

### 1. Standalone Service Module

**File:** `backend/recurring_tasks/recurring_service.py`

This module is **completely independent** and can be imported or disabled without affecting tasks.py.

```python
"""
Standalone Recurring Tasks Service
Handles automatic creation of recurring task instances.
Can be disabled via ENABLE_RECURRING_TASKS environment variable.
"""
import os
from datetime import datetime, timedelta
import uuid

# Feature flag - can be disabled in .env
ENABLE_RECURRING_TASKS = os.getenv('ENABLE_RECURRING_TASKS', 'true').lower() == 'true'


class RecurringTaskService:
    """
    Standalone service for managing recurring tasks.
    
    This service is decoupled from the main task service and can be
    disabled without affecting existing functionality.
    """
    
    def __init__(self, tasks_collection, socketio_instance):
        """
        Initialize with MongoDB collection and SocketIO instance.
        
        Args:
            tasks_collection: MongoDB collection for tasks
            socketio_instance: SocketIO instance for emitting events
        """
        self.tasks_collection = tasks_collection
        self.socketio = socketio_instance
        self.enabled = ENABLE_RECURRING_TASKS
    
    def is_enabled(self):
        """Check if recurring tasks feature is enabled."""
        return self.enabled
    
    def should_create_next_task(self, task_data):
        """
        Determine if a next recurring task should be created.
        
        Args:
            task_data: The task document from MongoDB
            
        Returns:
            bool: True if next task should be created
        """
        if not self.enabled:
            return False
        
        # Check if task has recurring fields
        is_recurring = task_data.get('is_recurring', False)
        has_interval = task_data.get('recurrence_interval_days')
        
        return is_recurring and has_interval and has_interval > 0
    
    def create_next_task(self, completed_task):
        """
        Create the next recurring task instance by calling existing task creation logic.
        
        This method builds a proper task payload and inserts it directly into MongoDB,
        then emits the same events as the normal task creation flow.
        
        Args:
            completed_task: The task document that was just marked as done
            
        Returns:
            dict: The newly created task or None if creation failed
        """
        if not self.enabled:
            print("⚠️ Recurring tasks feature is disabled", flush=True)
            return None
        
        try:
            # Validate recurring fields
            interval_days = completed_task.get('recurrence_interval_days')
            if not interval_days or interval_days < 1:
                print("⚠️ Invalid recurrence interval, skipping next task", flush=True)
                return None
            
            # Calculate new due date
            new_due_date = (datetime.now() + timedelta(days=interval_days)).isoformat()
            
            # Build new task payload using existing task properties
            new_task = self._build_task_payload(completed_task, new_due_date)
            
            # Insert directly into MongoDB (same as add_task does)
            result = self.tasks_collection.insert_one(new_task)
            
            # Emit SocketIO event (same as add_task does)
            self._emit_task_created_event(new_task, result.inserted_id)
            
            print(f"✅ Created recurring task {new_task['taskId']} from {completed_task['taskId']}", flush=True)
            return new_task
            
        except Exception as e:
            # Fail gracefully - don't break the main flow
            print(f"❌ Failed to create recurring task: {str(e)}", flush=True)
            print("Main task completion flow continues normally", flush=True)
            return None
    
    def _generate_task_id(self):
        """Generate unique task ID (same format as existing tasks)."""
        return f"TSK-{uuid.uuid4().hex[:6].upper()}"
    
    def _build_task_payload(self, source_task, new_due_date):
        """
        Build new task payload by copying properties from source task.
        
        Args:
            source_task: Original completed task
            new_due_date: Calculated due date for new task
            
        Returns:
            dict: New task document ready for MongoDB insertion
        """
        return {
            # New task identity
            'taskId': self._generate_task_id(),
            'datetime_created': datetime.now().isoformat(),
            'status': 'to_do',  # Always start fresh
            'due_date': new_due_date,
            
            # Copy from source task
            'creatorId': source_task['creatorId'],
            'ownerId': source_task['ownerId'],
            'title': source_task['title'],
            'description': source_task['description'],
            'priority': source_task['priority'],
            'assigned_users': source_task.get('assigned_users', []),
            'tags': source_task.get('tags', []),
            'project': source_task.get('project', ''),
            
            # Recurring task fields
            'is_recurring': True,
            'recurrence_interval_days': source_task['recurrence_interval_days'],
            'recurring_series_id': source_task['recurring_series_id'],
            'recurring_parent_id': source_task['taskId']  # Link to completed task
        }
    
    def _emit_task_created_event(self, task_data, inserted_id):
        """
        Emit SocketIO event for new task (same as add_task does).
        
        Args:
            task_data: The task document
            inserted_id: MongoDB ObjectId of inserted document
        """
        try:
            emit_data = task_data.copy()
            emit_data['_id'] = str(inserted_id)
            self.socketio.emit("task_created", emit_data)
        except Exception as e:
            print(f"⚠️ Failed to emit task_created event: {str(e)}", flush=True)
            # Continue anyway - task was created successfully
    
    def validate_recurring_fields(self, task_data):
        """
        Validate recurring task fields during task creation.
        
        Args:
            task_data: Task data from request
            
        Returns:
            tuple: (is_valid, error_message)
        """
        is_recurring = task_data.get('is_recurring', False)
        
        if not is_recurring:
            # Not a recurring task, validation passes
            return True, None
        
        # Validate interval
        interval = task_data.get('recurrence_interval_days')
        if not interval:
            return False, "recurrence_interval_days is required when is_recurring=true"
        
        try:
            interval = int(interval)
            if interval < 1:
                return False, "recurrence_interval_days must be >= 1"
        except (ValueError, TypeError):
            return False, "recurrence_interval_days must be a valid integer"
        
        return True, None
    
    def prepare_recurring_fields(self, task_data, is_new_task=True):
        """
        Prepare and normalize recurring fields for a task.
        
        Args:
            task_data: Task data from request
            is_new_task: Whether this is a brand new task (True) or update (False)
            
        Returns:
            dict: Normalized recurring fields to add to task
        """
        is_recurring = task_data.get('is_recurring', False)
        
        if not is_recurring:
            # Ensure non-recurring tasks have null recurring fields
            return {
                'is_recurring': False,
                'recurrence_interval_days': None,
                'recurring_series_id': None,
                'recurring_parent_id': None
            }
        
        # For recurring tasks
        interval = int(task_data.get('recurrence_interval_days', 0))
        
        fields = {
            'is_recurring': True,
            'recurrence_interval_days': interval,
            'recurring_parent_id': None  # New tasks have no parent
        }
        
        # Generate series ID only for brand new tasks
        if is_new_task:
            fields['recurring_series_id'] = f"REC-{uuid.uuid4().hex[:8].upper()}"
        else:
            # Preserve existing series ID if updating
            fields['recurring_series_id'] = task_data.get('recurring_series_id')
        
        return fields


# Global instance (initialized in tasks.py)
_recurring_service = None


def get_recurring_service():
    """Get the global recurring service instance."""
    return _recurring_service


def initialize_recurring_service(tasks_collection, socketio_instance):
    """
    Initialize the global recurring service instance.
    Should be called once during tasks.py startup.
    """
    global _recurring_service
    _recurring_service = RecurringTaskService(tasks_collection, socketio_instance)
    
    if _recurring_service.is_enabled():
        print("✅ Recurring tasks service initialized and enabled", flush=True)
    else:
        print("⚠️ Recurring tasks service initialized but DISABLED", flush=True)
    
    return _recurring_service
```

### 2. Integration Points (Minimal Changes to tasks.py)

**File:** `backend/tasks/tasks.py`

Only **3 small changes** needed:

#### Change 1: Import and Initialize (Top of file)
```python
# Add this import at the top
from recurring_tasks.recurring_service import initialize_recurring_service, get_recurring_service

# After MongoDB connection
client, db, tasks = get_mongodb_connection()

# Initialize recurring service (can be disabled via env var)
recurring_service = initialize_recurring_service(tasks, socketio)
```

#### Change 2: Add Validation Hook in add_task()
```python
@app.route('/add_task', methods=['POST'])
def add_task():
    data = request.get_json()
    
    # Existing validation...
    required_fields = ['creatorId', 'ownerId', 'title', ...]
    missing_fields = [field for field in required_fields if field not in data]
    if missing_fields:
        return jsonify({"code": 400, "message": f"Missing required fields: {', '.join(missing_fields)}"}), 400
    
    # NEW: Validate recurring fields (if feature is enabled)
    if recurring_service and recurring_service.is_enabled():
        is_valid, error_msg = recurring_service.validate_recurring_fields(data)
        if not is_valid:
            return jsonify({"code": 400, "message": error_msg}), 400
        
        # Add normalized recurring fields
        recurring_fields = recurring_service.prepare_recurring_fields(data, is_new_task=True)
        data.update(recurring_fields)
    else:
        # Feature disabled - set default values
        data.update({
            'is_recurring': False,
            'recurrence_interval_days': None,
            'recurring_series_id': None,
            'recurring_parent_id': None
        })
    
    # Existing logic continues unchanged...
    data['status'] = 'to_do'
    data['datetime_created'] = datetime.now().isoformat()
    data['taskId'] = generate_task_id()
    result = tasks.insert_one(data)
    # ... rest of existing code
```

#### Change 3: Add Hook in update_task_status()
```python
@app.route('/update_task_status', methods=['PUT'])
def update_task_status():
    try:
        data = request.get_json()
        # Existing validation...
        
        # NEW: Get task before updating (to check if recurring)
        try:
            query = {"_id": ObjectId(data["taskId"])}
        except:
            query = {"taskId": data["taskId"]}
        
        task = tasks.find_one(query)
        
        # Existing update logic...
        result = tasks.update_one(query, {"$set": {"status": data['status']}})
        if result.matched_count == 0:
            return jsonify({"error": "Task not found"}), 404
        
        # NEW: Create next recurring task if needed (STANDALONE - won't break if fails)
        if data['status'] == 'done' and task:
            if recurring_service and recurring_service.is_enabled():
                if recurring_service.should_create_next_task(task):
                    # This is non-blocking and fails gracefully
                    recurring_service.create_next_task(task)
        
        # Existing socket emit...
        socketio.emit("task_moved", {"taskId": data["taskId"], "status": data["status"]})
        return jsonify({"message": "Task status updated successfully"})
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500
```

### 3. No Changes Needed

These endpoints work perfectly as-is:
- ✅ `/delete_task` - Deletion naturally stops recurring series
- ✅ `/update_task_details` - Can optionally add protection later
- ✅ `/get_tasks` - Will automatically include recurring fields

## Feature Flag Control

### Environment Variable
```bash
# .env file
ENABLE_RECURRING_TASKS=true   # Enable (default)
ENABLE_RECURRING_TASKS=false  # Disable completely
```

### Docker Configuration
```yaml
# docker-compose.yml
tasks:
  environment:
    - ENABLE_RECURRING_TASKS=true
```

## Benefits of This Architecture

### 1. **Decoupled & Safe**
- Recurring logic is in separate module
- Can be disabled without touching tasks.py
- If recurring service fails, main task flow continues

### 2. **No Code Duplication**
- Reuses existing MongoDB insertion
- Reuses existing SocketIO events
- Builds task payload using same format

### 3. **Minimal Touchpoints**
- Only 3 small additions to tasks.py
- No modifications to existing functions' core logic
- Easy to review changes

### 4. **Easy to Test**
```python
# Can test recurring service independently
from recurring_tasks.recurring_service import RecurringTaskService

service = RecurringTaskService(mock_db, mock_socketio)
service.create_next_task(sample_task)
```

### 5. **Easy to Disable**
```bash
# Simply set environment variable
ENABLE_RECURRING_TASKS=false
```

## Error Handling Strategy

The module **fails gracefully** at every step:

```python
try:
    # Create recurring task
    recurring_service.create_next_task(task)
except Exception as e:
    # Log error but don't crash
    print(f"Recurring task creation failed: {e}")
    # Main task completion still succeeds
```

## Implementation Checklist

### Phase 1: Create Module (No Impact)
- [ ] Create `backend/recurring_tasks/__init__.py`
- [ ] Create `backend/recurring_tasks/recurring_service.py`
- [ ] Add feature flag in environment variables
- [ ] Test module independently

### Phase 2: Integrate (Minimal Changes)
- [ ] Add import in `tasks.py`
- [ ] Add initialization after MongoDB connection
- [ ] Add validation hook in `add_task()`
- [ ] Add creation hook in `update_task_status()`
- [ ] Test with feature enabled
- [ ] Test with feature disabled

### Phase 3: Verify Safety
- [ ] Verify existing tasks still work
- [ ] Verify feature can be disabled
- [ ] Verify failures don't break main flow
- [ ] Test all edge cases

## Rollback Strategy

If anything goes wrong:

1. **Immediate Fix:** Set `ENABLE_RECURRING_TASKS=false`
2. **Quick Rollback:** Comment out the 3 integration points
3. **Full Rollback:** Remove import and initialization

The existing task service continues to work perfectly in all cases.