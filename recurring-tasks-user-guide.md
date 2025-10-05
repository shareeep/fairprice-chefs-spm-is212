# Recurring Tasks User Guide

## What are Recurring Tasks?
Recurring tasks are tasks that automatically repeat at specified intervals. When you mark a recurring task as "Done", a new task with the same details is automatically created for the next occurrence.

## How to Create a Recurring Task

### Step 1: Open the Create Task Dialog
1. Navigate to the Task Board
2. Click the "+" button to create a new task

### Step 2: Fill in Task Details
1. Enter the task title and description
2. Set the priority, project, and due date
3. Assign the task to users as needed

### Step 3: Enable Recurring Task
1. Check the "Recurring Task" checkbox
2. Enter the recurrence interval in days (e.g., 1 for daily, 7 for weekly)
3. The interval must be at least 1 day

### Step 4: Create the Task
1. Click "Create Task"
2. Your recurring task will appear in the task board

## How Recurring Tasks Work

### When You Complete a Recurring Task
1. When you change a recurring task's status to "Done":
   - The current task is marked as completed
   - A new task is automatically created
   - The new task has the same details as the original
   - The due date is set to today + recurrence interval days

### Example
- Original task: "Daily Standup" due Oct 5, 2025, interval 1 day
- When you mark it as done on Oct 5:
  - New task created: "Daily Standup" due Oct 6, 2025
  - Status of new task: "To-Do"
  - All other details remain the same

### Stopping a Recurring Task Series
To stop a recurring task series:
1. Delete any task in the series
2. Once deleted, no new tasks will be created
3. Existing completed tasks remain in your history

## Viewing Recurring Tasks
Recurring tasks are displayed with a special indicator:
- Blue badge showing "↺ Every X days"
- This helps you quickly identify which tasks are recurring

## Editing Recurring Tasks
Important limitations:
- You cannot change the recurrence settings after creating a task
- You can edit other task details (title, description, etc.)
- Changes to the original task do not affect already created future tasks

## Best Practices

### 1. Choose Appropriate Intervals
- Daily tasks: interval = 1
- Weekly tasks: interval = 7
- Monthly tasks: interval = 30 (approximate)

### 2. Use Descriptive Titles
Since recurring tasks create multiple instances, use clear titles that make sense for all occurrences.

### 3. Set Realistic Due Dates
The automatic due date calculation works from the completion date, not the original due date.

### 4. Monitor Task Series
Keep track of your recurring task series and delete them when no longer needed to avoid clutter.

## Troubleshooting

### Issue: New Task Not Created
- Ensure the original task status was changed to "Done" (not deleted)
- Check that the task had `is_recurring=true` and a valid interval

### Issue: Incorrect Due Date on New Task
- New tasks are due today + interval days, not original due date + interval
- This ensures late completions don't create overdue tasks

### Issue: Cannot Edit Recurrence Settings
- Recurrence settings can only be set when creating a task
- This prevents breaking the task series

## FAQ

### Can I have different intervals for different weeks?
Currently, all instances in a series use the same interval. For varying schedules, create separate recurring tasks.

### What happens if I don't complete a recurring task?
Nothing - the series continues unchanged. You can complete it later, and the next task will be due from the completion date.

### Can I see all tasks in a series?
Currently, you can identify series by the recurring series ID in the task details, but there's no visual grouping.

### What if I set an interval of 0 or negative?
The system requires intervals of at least 1 day. Values less than 1 are not allowed.

## Technical Details

### Task Fields
Recurring tasks include these additional fields:
- `is_recurring`: Boolean flag
- `recurrence_interval_days`: Number of days between tasks
- `recurring_series_id`: Unique identifier for the series
- `recurring_parent_id`: Links to the previous task in the series

### API Integration
The backend automatically handles:
- Creating new tasks when originals are completed
- Setting correct due dates
- Maintaining series consistency
- Emitting real-time updates via WebSocket