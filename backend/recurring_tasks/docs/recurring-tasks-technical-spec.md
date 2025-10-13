# Recurring Tasks Technical Specification

## Overview
This document provides detailed technical specifications for implementing recurring tasks in the frontend application. The implementation will allow users to create tasks that automatically repeat at specified intervals.

## Backend API Changes

### New Fields in Task Object
The backend now supports these additional fields in task objects:
- `is_recurring`: Boolean (optional) - Indicates if the task is recurring
- `recurrence_interval_days`: Integer (optional) - Number of days between task recurrences
- `recurring_series_id`: String (optional) - Unique identifier for the entire recurring series
- `recurring_parent_id`: String (optional) - TaskId of the previous task in the series

### API Endpoints

#### POST /add_task
New optional fields in request body:
```json
{
  "is_recurring": true,
  "recurrence_interval_days": 5
}
```

#### PUT /update_task_status
Behavior change:
- When status changes to "done" and task is recurring → automatically creates next task instance
- Emits "task_created" socket event for the new task

## Frontend Implementation Details

### 1. Type Definitions Update

#### File: `frontend/src/types/project.ts`
Update the Task interface:
```typescript
export interface Task {
  _id?: string;
  taskId: string;
  title: string;
  description: string;
  status: "to_do" | "in_progress" | "done" | "blocked";
  priority: "Low" | "Medium" | "High" | "Urgent";
  creatorId: string;
  ownerId: string;
  assigned_users: string[];
  tags?: string;
  project: string;
  due_date?: string;
  created_date: string;
  datetime_created?: string;
  // New recurring task fields
  is_recurring?: boolean;
  recurrence_interval_days?: number;
  recurring_series_id?: string;
  recurring_parent_id?: string;
}
```

#### File: `frontend/src/components/taskcard.tsx`
Update the Task type:
```typescript
export type Task = {
  taskId?: string;
  title: string;
  description?: string;
  creatorId?: string;
  ownerId?: string;
  priority?: "Low" | "Medium" | "High";
  assigned_users?: string[];
  tags?: string;
  project?: string;
  due_date?: string;
  status?: ColumnKey;
  // New recurring task fields
  is_recurring?: boolean;
  recurrence_interval_days?: number;
  recurring_series_id?: string;
  recurring_parent_id?: string;
};
```

### 2. Create Task Form Updates

#### File: `frontend/src/pages/taskboard.tsx`
Add new state variables:
```typescript
const [isRecurring, setIsRecurring] = useState(false);
const [recurrenceInterval, setRecurrenceInterval] = useState(1);
```

Add form elements to the create task dialog:
```jsx
<div>
  <div className="flex items-center space-x-2">
    <input
      type="checkbox"
      id="is_recurring"
      checked={isRecurring}
      onChange={(e) => setIsRecurring(e.target.checked)}
    />
    <Label htmlFor="is_recurring">Recurring Task</Label>
  </div>
</div>

{isRecurring && (
  <div>
    <Label htmlFor="recurrence_interval">Recurrence Interval (days)</Label>
    <Input
      id="recurrence_interval"
      type="number"
      min="1"
      value={recurrenceInterval}
      onChange={(e) => setRecurrenceInterval(parseInt(e.target.value) || 1)}
    />
  </div>
)}
```

Update the createTask function to include recurring fields:
```typescript
const payload = {
  creatorId: currentUserId,
  ownerId: selectedOwnerId,
  title: newTitle.trim(),
  description: newDesc.trim(),
  priority: newPriority,
  assigned_users: cleanAssignees,
  tags: newTags.trim(),
  project: newProject,
  due_date: newDueDate,
  status: newColumn,
  // Recurring task fields
  is_recurring: isRecurring,
  recurrence_interval_days: isRecurring ? recurrenceInterval : undefined
};
```

Add validation:
```typescript
const isCreateDisabled = !newTitle.trim() || !newDesc.trim() || !newDueDate.trim() || 
  (isRecurring && (!recurrenceInterval || recurrenceInterval < 1));
```

### 3. Edit Task Form Updates

#### File: `frontend/src/pages/taskboard.tsx`
Add new state variables:
```typescript
const [editIsRecurring, setEditIsRecurring] = useState(false);
const [editRecurrenceInterval, setEditRecurrenceInterval] = useState(1);
```

Initialize these values when opening the edit form:
```typescript
function openEdit(t: Task) {
  setEditDraft({ ...t });
  setEditAssignees([...(t.assigned_users ?? [])]);
  setEditDueDate(t.due_date ?? "");
  setEditIsRecurring(t.is_recurring ?? false);
  setEditRecurrenceInterval(t.recurrence_interval_days ?? 1);
  setShowEdit(true);
}
```

Add form elements to the edit task dialog:
```jsx
<div>
  <div className="flex items-center space-x-2">
    <input
      type="checkbox"
      id="edit_is_recurring"
      checked={editIsRecurring}
      onChange={(e) => setEditIsRecurring(e.target.checked)}
      disabled={editDraft?.is_recurring} // Can't change recurring status after creation
    />
    <Label htmlFor="edit_is_recurring">Recurring Task</Label>
  </div>
</div>

{editIsRecurring && (
  <div>
    <Label htmlFor="edit_recurrence_interval">Recurrence Interval (days)</Label>
    <Input
      id="edit_recurrence_interval"
      type="number"
      min="1"
      value={editRecurrenceInterval}
      onChange={(e) => setEditRecurrenceInterval(parseInt(e.target.value) || 1)}
    />
  </div>
)}
```

Update the saveEdit function to include recurring fields:
```typescript
const basePayload: any = {
  taskId: editDraft.taskId,
  title: editDraft.title?.trim(),
  description: editDraft.description?.trim(),
  priority: editDraft.priority,
  tags: editDraft.tags?.trim(),
  project: editDraft.project,
  due_date: editDueDate,
  // Note: Recurring fields cannot be edited after creation
};
```

### 4. Task Display Updates

#### File: `frontend/src/components/taskcard.tsx`
Add visual indicator for recurring tasks:
```jsx
<div className="flex items-start gap-2">
  {/* Status dropdown */}
  <div className="relative" onClick={(e) => e.stopPropagation()}>
    <select
      value={status}
      onChange={(e) => onStatusChange?.(task, e.target.value as ColumnKey)}
      className={`appearance-none rounded-full px-2 py-0.5 pr-6 text-[10px] font-medium ${meta.badge} focus:outline-none`}
    >
      <option value="to_do">To-Do</option>
      <option value="in_progress">In Progress</option>
      <option value="done">Done</option>
      <option value="blocked">Blocked</option>
    </select>
    {/* caret */}
    <svg
      className="pointer-events-none absolute right-1 top-1/2 h-3 w-3 -translate-y-1/2 opacity-60"
      viewBox="0 0 20 20" fill="currentColor"
    >
      <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 10.94l3.71-3.71a.75.75 0 1 1 1.06 1.06l-4.24 4.24a.75.75 0 0 1-1.06 0L5.21 8.29a.75.75 0 0 1 .02-1.08z"/>
    </svg>
  </div>

  {/* Recurring task indicator */}
  {task.is_recurring && (
    <span className="text-[10px] font-medium text-blue-600 bg-blue-100 rounded-full px-2 py-0.5">
      ↻ Every {task.recurrence_interval_days} days
    </span>
  )}

  <span className="ml-auto text-[10px] font-medium text-black/50">
    {task.taskId ?? "error"}
  </span>
</div>
```

### 5. WebSocket Integration

The frontend should listen for the new `task_created` event that is emitted when a recurring task is completed:

```typescript
// In useTaskBoard hook or wherever WebSocket events are handled
socket.on("task_created", (newTask: Task) => {
  // Add the new task to the appropriate column
  // The UI will automatically show the new recurring task
});
```

## Error Handling

1. **Validation Errors**: 
   - Show error message if user tries to create recurring task without interval
   - Show error message if interval is less than 1

2. **API Errors**:
   - Handle 400 errors from backend validation
   - Show user-friendly error messages

3. **UI State Management**:
   - Disable recurring fields editing for existing recurring tasks
   - Clear form state properly when closing dialogs

## Testing Plan

### Unit Tests
1. Test Task type with recurring fields
2. Test form validation logic
3. Test API payload construction

### Integration Tests
1. Create recurring task and verify fields are sent to backend
2. Edit recurring task and verify fields are handled correctly
3. Display recurring task indicator in TaskCard
4. Verify non-recurring tasks work as before

### End-to-End Tests
1. Create recurring task with 1-day interval
2. Mark task as done
3. Verify new task is created automatically
4. Verify new task has correct due date
5. Verify new task is linked to original task

## Security Considerations

1. Only task creator should be able to edit recurring settings
2. Recurring fields should be validated on both frontend and backend
3. Proper error handling for invalid recurrence intervals

## Performance Considerations

1. Efficient rendering of task indicators
2. Minimal impact on existing task operations
3. Proper cleanup of event listeners

## Accessibility

1. Proper labeling of new form elements
2. Keyboard navigation support
3. Screen reader compatibility for recurring indicators

## Mobile Responsiveness

1. Ensure form elements are properly sized on mobile
2. Verify recurring indicators are visible on smaller screens
3. Test touch interactions with new form elements