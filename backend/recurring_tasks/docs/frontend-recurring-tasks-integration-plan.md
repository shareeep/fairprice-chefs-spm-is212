# Frontend Integration Plan for Recurring Tasks

## Overview
This document outlines the changes needed to integrate recurring tasks functionality into the frontend application. The backend already supports recurring tasks, and we need to update the frontend to allow users to create and manage recurring tasks.

## Backend Implementation Summary
The backend has already implemented recurring tasks with the following fields:
- `is_recurring`: Boolean - indicates if a task is recurring
- `recurrence_interval_days`: Integer - number of days between recurrences
- `recurring_series_id`: String - unique ID for the entire series
- `recurring_parent_id`: String - taskId of the previous task in the series

## Required Frontend Changes

### 1. Update Task Types
File: `frontend/src/types/project.ts`
Add the recurring fields to the Task interface:
```typescript
export interface Task {
  // ... existing fields ...
  is_recurring?: boolean;
  recurrence_interval_days?: number;
  recurring_series_id?: string;
  recurring_parent_id?: string;
}
```

### 2. Update TaskCard Component Types
File: `frontend/src/components/taskcard.tsx`
Update the Task type definition to include recurring fields:
```typescript
export type Task = {
  // ... existing fields ...
  is_recurring?: boolean;
  recurrence_interval_days?: number;
  recurring_series_id?: string;
  recurring_parent_id?: string;
};
```

### 3. Add Recurring Task Fields to Create Task Form
File: `frontend/src/pages/taskboard.tsx`
In the create task form, add:
- Checkbox for "Is Recurring Task"
- Number input for "Recurrence Interval (days)" (only visible when recurring is checked)
- Validation to ensure interval is provided when recurring is checked

### 4. Add Recurring Task Fields to Edit Task Form
File: `frontend/src/pages/taskboard.tsx`
In the edit task form, add the same fields as in the create form.

### 5. Update Task Display
File: `frontend/src/components/taskcard.tsx`
Add visual indicators for recurring tasks:
- Icon or badge to show that a task is recurring
- Display of recurrence interval in days

### 6. Update API Calls
Files: `frontend/src/pages/taskboard.tsx`
Update the create and edit task API calls to include the new recurring fields.

## Implementation Steps

### Step 1: Update Type Definitions
1. Update `Task` interface in `frontend/src/types/project.ts`
2. Update `Task` type in `frontend/src/components/taskcard.tsx`

### Step 2: Update Create Task Form
1. Add "Is Recurring" checkbox to create task form
2. Add "Recurrence Interval" number input (conditional on checkbox)
3. Add validation logic
4. Update API payload to include recurring fields

### Step 3: Update Edit Task Form
1. Add "Is Recurring" checkbox to edit task form
2. Add "Recurrence Interval" number input (conditional on checkbox)
3. Add validation logic
4. Update API payload to include recurring fields

### Step 4: Update Task Display
1. Add visual indicator for recurring tasks in TaskCard
2. Show recurrence interval information

### Step 5: Testing
1. Test creating a recurring task
2. Test editing a recurring task
3. Test that non-recurring tasks still work as before
4. Verify API calls include the new fields

## API Integration Details

### Create Task Endpoint
The `/add_task` endpoint now accepts these additional fields:
- `is_recurring`: boolean (optional, default: false)
- `recurrence_interval_days`: integer (required if is_recurring=true)

### Update Task Status Endpoint
When a task with `is_recurring=true` and `status=done` is updated, the backend automatically creates a new task with:
- New taskId
- Due date = today + recurrence_interval_days
- Same properties as original task
- `recurring_parent_id` set to original task's taskId

## User Experience Considerations

1. **Clear Indication**: Users should easily identify which tasks are recurring
2. **Simple Controls**: The recurring task options should be easy to understand
3. **Consistent Behavior**: Recurring tasks should behave consistently with regular tasks in all other aspects
4. **Error Handling**: Proper validation and error messages for invalid recurrence intervals

## Testing Scenarios

1. Create a new recurring task with interval = 1 day
2. Create a new recurring task with interval = 7 days
3. Mark a recurring task as done and verify a new task is created
4. Edit a recurring task and verify the changes don't affect the recurrence logic
5. Create a regular (non-recurring) task and verify it works as before
6. Delete a recurring task and verify no new tasks are created

## Future Enhancements

1. Display recurring task history/series
2. Ability to pause or modify recurrence settings
3. Advanced recurrence patterns (weekly, monthly, etc.)