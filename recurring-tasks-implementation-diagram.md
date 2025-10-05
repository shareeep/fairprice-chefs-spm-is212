# Recurring Tasks Implementation Diagram

## System Architecture

```mermaid
graph TD
    A[Frontend UI] --> B[Task Board Page]
    B --> C[Create Task Form]
    B --> D[Edit Task Form]
    B --> E[Task Card Display]
    B --> F[Task API Calls]
    
    F --> G[Backend Tasks Service]
    G --> H[MongoDB]
    G --> I[SocketIO Events]
    
    I --> J[Frontend WebSocket]
    J --> B
    
    subgraph "Frontend Components"
        C
        D
        E
    end
    
    subgraph "Backend Services"
        G
        H
        I
    end
```

## Task Creation Flow

```mermaid
flowchart TD
    A[User opens Create Task] --> B[Fill basic task details]
    B --> C{Enable Recurring?}
    C -->|No| D[Create regular task]
    C -->|Yes| E[Show recurrence options]
    E --> F[Set interval days]
    F --> G[Validate interval >= 1]
    G --> H[Create task with recurring fields]
    H --> I[Send to backend API]
    I --> J[Task saved to database]
    J --> K[Emit task_created event]
    K --> L[Task appears in UI]
```

## Task Completion Flow

```mermaid
flowchart TD
    A[User marks task as Done] --> B[Update task status]
    B --> C{Is task recurring?}
    C -->|No| D[Regular completion]
    C -->|Yes| E[Backend creates new task]
    E --> F[Calculate new due date]
    F --> G[Clone task properties]
    G --> H[Set recurring parent ID]
    H --> I[Save new task to DB]
    I --> J[Emit task_created event]
    J --> K[New task appears in UI]
```

## Frontend Component Updates

### Task Type Interface
```typescript
// Updated Task interface
export interface Task {
  // ... existing fields ...
  is_recurring?: boolean;
  recurrence_interval_days?: number;
  recurring_series_id?: string;
  recurring_parent_id?: string;
}
```

### Create Task Form
```jsx
// New form elements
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

### Task Card Display
```jsx
// Recurring task indicator
{task.is_recurring && (
  <span className="text-[10px] font-medium text-blue-600 bg-blue-100 rounded-full px-2 py-0.5">
    ↻ Every {task.recurrence_interval_days} days
  </span>
)}
```

## API Integration Points

### Create Task Endpoint
```typescript
// Updated payload
const payload = {
  // ... existing fields ...
  is_recurring: isRecurring,
  recurrence_interval_days: isRecurring ? recurrenceInterval : undefined
};
```

### WebSocket Event Handling
```typescript
// Listen for new recurring tasks
socket.on("task_created", (newTask: Task) => {
  // Add to UI automatically
  addTaskToBoard(newTask);
});
```

## User Interface Mockups

### Create Task Form with Recurring Options
```
+-------------------------------------+
|           Create New Task           |
+-------------------------------------+
| Title: [__________________________] |
| Description: [____________________] |
|                                     |
| [x] Recurring Task                  |
| Recurrence Interval (days): [7]     |
|                                     |
| Priority: [High]                    |
| Project: [Project A]                |
| Due Date: [2025-10-10]              |
|                                     |
| [Cancel] [Create Task]              |
+-------------------------------------+
```

### Task Card with Recurring Indicator
```
+-------------------------------------+
| ● To-Do  ↻ Every 7 days        TSK1 |
+-------------------------------------+
| Weekly Team Meeting                 |
|                                     |
| Discuss project progress and ...    |
|                                     |
| Main Assignee: John Doe             |
| Priority: High                      |
| Project: Project A                  |
| Due: 10-10-2025                     |
|                                     |
|                              [X]    |
+-------------------------------------+
```

## Implementation Sequence

```mermaid
gantt
    title Recurring Tasks Implementation
    dateFormat  YYYY-MM-DD
    section Planning
    Technical Spec :done, des1, 2025-10-05, 1d
    User Guide :done, des2, 2025-10-05, 1d
    section Frontend
    Update Types :active, dev1, 2025-10-06, 2d
    Create Form Updates :active, dev2, 2025-10-07, 2d
    Edit Form Updates :active, dev3, 2025-10-08, 2d
    Task Display Updates :active, dev4, 2025-10-09, 1d
    section Testing
    Unit Tests :test1, 2025-10-10, 1d
    Integration Tests :test2, 2025-10-11, 1d
    End-to-End Tests :test3, 2025-10-12, 1d
```

## Error Handling Flow

```mermaid
flowchart TD
    A[User submits form] --> B{Validate recurring fields}
    B -->|Missing interval| C[Show error: Interval required]
    B -->|Interval < 1| D[Show error: Interval must be >= 1]
    B -->|Valid| E[Send to backend]
    E --> F{Backend validation}
    F -->|Success| G[Task created]
    F -->|Error| H[Show backend error]
```

## Data Flow Diagram

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant M as MongoDB
    participant S as SocketIO

    U->>F: Create recurring task
    F->>B: POST /add_task with recurring fields
    B->>M: Save task with recurring data
    B->>S: Emit task_created event
    S->>F: Broadcast new task
    F->>U: Display task in UI

    U->>F: Mark task as done
    F->>B: PUT /update_task_status
    B->>M: Update task status
    B->>B: Check if recurring
    B->>B: Create new task instance
    B->>M: Save new task
    B->>S: Emit task_created event
    S->>F: Broadcast new task
    F->>U: Display new task in UI