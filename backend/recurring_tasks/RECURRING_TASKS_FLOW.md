# Recurring Tasks Flow Diagrams

## 1. Task Creation Flow

```mermaid
flowchart TD
    A[User creates task] --> B{is_recurring = true?}
    B -->|No| C[Create regular task]
    B -->|Yes| D{Valid interval days?}
    D -->|No| E[Return 400 error]
    D -->|Yes| F[Generate recurring_series_id]
    F --> G[Set recurring_parent_id = null]
    G --> H[Save task with recurring fields]
    H --> I[Return success with taskId]
    
    C --> I
    
    style B fill:#e1f5ff
    style D fill:#e1f5ff
    style F fill:#d4edda
    style H fill:#d4edda
```

## 2. Task Completion Flow (Main Logic)

```mermaid
flowchart TD
    A[User marks task as done] --> B[Update task status to done]
    B --> C{Is task recurring?}
    C -->|No| D[Just update status]
    C -->|Yes| E[Calculate new due date]
    E --> F[new_due = today + interval_days]
    F --> G[Clone task properties]
    G --> H[Generate new taskId]
    H --> I[Set status = to_do]
    I --> J[Set recurring_parent_id = current taskId]
    J --> K[Keep same recurring_series_id]
    K --> L[Save new task to DB]
    L --> M[Emit task_created event]
    M --> N[Return success]
    
    D --> N
    
    style C fill:#e1f5ff
    style E fill:#fff3cd
    style F fill:#fff3cd
    style L fill:#d4edda
    style M fill:#d4edda
```

## 3. Task Deletion Flow (Series Termination)

```mermaid
flowchart TD
    A[User deletes task] --> B[Delete task from DB]
    B --> C[Emit task_deleted event]
    C --> D{Was this a recurring task?}
    D -->|Yes| E[Series stops here]
    D -->|No| F[Just a regular deletion]
    E --> G[No future tasks will be created]
    F --> G
    G --> H[Return success]
    
    style D fill:#e1f5ff
    style E fill:#f8d7da
    style G fill:#d4edda
```

## 4. Complete Recurring Task Series Timeline

```mermaid
gantt
    title Recurring Task Series Example (5-day interval)
    dateFormat YYYY-MM-DD
    section Task 1
    Task 1 Active     :a1, 2025-10-01, 3d
    Task 1 Done       :milestone, m1, 2025-10-04, 0d
    section Task 2
    Task 2 Created    :milestone, c2, 2025-10-04, 0d
    Task 2 Active     :a2, 2025-10-04, 5d
    Task 2 Done       :milestone, m2, 2025-10-09, 0d
    section Task 3
    Task 3 Created    :milestone, c3, 2025-10-09, 0d
    Task 3 Active     :a3, 2025-10-09, 5d
    Task 3 Done       :milestone, m3, 2025-10-14, 0d
    section Task 4
    Task 4 Created    :milestone, c4, 2025-10-14, 0d
    Task 4 Active     :a4, 2025-10-14, 5d
```

## 5. Task Completion Scenarios

### Scenario A: Completed Early

```mermaid
sequenceDiagram
    participant User
    participant API
    participant DB
    participant Socket
    
    Note over User,Socket: Task due: Oct 5, Interval: 5 days
    User->>API: Mark task done (Oct 3)
    API->>DB: Update status to done
    API->>API: Calculate new due date
    Note over API: Oct 3 + 5 days = Oct 8
    API->>DB: Create new task (due Oct 8)
    DB-->>API: Task created
    API->>Socket: Emit task_created
    Socket-->>User: New task appears in UI
    API-->>User: Success response
```

### Scenario B: Completed Late

```mermaid
sequenceDiagram
    participant User
    participant API
    participant DB
    participant Socket
    
    Note over User,Socket: Task due: Oct 5, Interval: 5 days
    User->>API: Mark task done (Oct 10)
    API->>DB: Update status to done
    API->>API: Calculate new due date
    Note over API: Oct 10 + 5 days = Oct 15
    API->>DB: Create new task (due Oct 15)
    DB-->>API: Task created
    API->>Socket: Emit task_created
    Socket-->>User: New task appears in UI
    API-->>User: Success response
```

### Scenario C: Series Terminated by Deletion

```mermaid
sequenceDiagram
    participant User
    participant API
    participant DB
    participant Socket
    
    Note over User,Socket: Active recurring task
    User->>API: Delete task
    API->>DB: Delete task document
    DB-->>API: Deleted
    API->>Socket: Emit task_deleted
    Socket-->>User: Task removed from UI
    API-->>User: Success response
    Note over User,Socket: Series ends - no future tasks
```

## 6. Data Relationship Diagram

```mermaid
erDiagram
    TASK_1 ||--o| TASK_2 : "creates_next"
    TASK_2 ||--o| TASK_3 : "creates_next"
    TASK_3 ||--o| TASK_4 : "creates_next"
    
    TASK_1 {
        string taskId "TSK-ABC001"
        string recurring_series_id "REC-XYZ789"
        string recurring_parent_id "null"
        int recurrence_interval_days "5"
        bool is_recurring "true"
        string status "done"
    }
    
    TASK_2 {
        string taskId "TSK-ABC002"
        string recurring_series_id "REC-XYZ789"
        string recurring_parent_id "TSK-ABC001"
        int recurrence_interval_days "5"
        bool is_recurring "true"
        string status "to_do"
    }
    
    TASK_3 {
        string taskId "TSK-ABC003"
        string recurring_series_id "REC-XYZ789"
        string recurring_parent_id "TSK-ABC002"
        int recurrence_interval_days "5"
        bool is_recurring "true"
        string status "to_do"
    }
    
    TASK_4 {
        string taskId "TSK-ABC004"
        string recurring_series_id "REC-XYZ789"
        string recurring_parent_id "TSK-ABC003"
        int recurrence_interval_days "5"
        bool is_recurring "true"
        string status "to_do"
    }
```

## 7. System Component Interaction

```mermaid
flowchart LR
    subgraph Client
        UI[Frontend UI]
    end
    
    subgraph Backend
        API[Flask API]
        HELPER[create_next_recurring_task]
    end
    
    subgraph Storage
        DB[(MongoDB)]
    end
    
    subgraph Realtime
        WS[SocketIO]
    end
    
    UI -->|1. Mark task done| API
    API -->|2. Update status| DB
    API -->|3. Check if recurring| HELPER
    HELPER -->|4. Create new task| DB
    HELPER -->|5. Emit event| WS
    WS -->|6. Notify| UI
    API -->|7. Response| UI
    
    style API fill:#d4edda
    style HELPER fill:#fff3cd
    style DB fill:#e1f5ff
    style WS fill:#f8d7da
```

## 8. Status State Machine

```mermaid
stateDiagram-v2
    [*] --> to_do: Task Created
    to_do --> in_progress: User starts task
    to_do --> blocked: Blocker found
    in_progress --> done: Task completed
    in_progress --> blocked: Blocker found
    blocked --> in_progress: Blocker resolved
    blocked --> to_do: Reset task
    done --> [*]: If not recurring
    done --> to_do: If recurring (new task)
    
    note right of done
        When status = done and is_recurring = true,
        a new task is automatically created
    end note
```

## Key Takeaways

1. **Simple Chain**: Each task creates only the next one when completed
2. **No Scheduling**: Tasks are created on-demand, not pre-scheduled
3. **Natural Termination**: Deleting or not completing stops the series
4. **Same Properties**: New tasks inherit all properties except status and due_date
5. **Trackable**: Use `recurring_series_id` to find all tasks in a series
6. **Linked**: Use `recurring_parent_id` to trace the chain backwards