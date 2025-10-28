"""
Standalone Recurring Tasks Service
Handles automatic creation of recurring task instances.
Can be disabled via ENABLE_RECURRING_TASKS environment variable.
"""
import os
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import uuid

# Feature flag - can be disabled in .env
ENABLE_RECURRING_TASKS = os.getenv('ENABLE_RECURRING_TASKS', 'true').lower() == 'true'
# Application timezone for date calculations (affects recurring due date)
APP_TIMEZONE = os.getenv('APP_TIMEZONE', 'Asia/Singapore')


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
            
            # Calculate new due date (date-only in configured timezone)
            try:
                now_local = datetime.now(ZoneInfo(APP_TIMEZONE))
            except Exception:
                # Fallback to naive datetime if timezone isn't available
                now_local = datetime.now()
            new_due_date = (now_local + timedelta(days=interval_days)).strftime('%d-%m-%Y')
            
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
        if 'recurrence_interval_days' not in task_data or task_data.get('recurrence_interval_days') is None:
            return False, "recurrence_interval_days is required when is_recurring=true"
        try:
            interval = int(task_data.get('recurrence_interval_days'))
        except (ValueError, TypeError):
            return False, "recurrence_interval_days must be a valid integer"
        if interval < 1:
            return False, "recurrence_interval_days must be >= 1"
        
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