# System Architecture for Project Management Features

## High-Level Architecture

```mermaid
graph TB
    subgraph "Frontend [React + Vite]"
        UI[User Interface]
        TQ[TanStack Query]
        ES[EventSource SSE]
    end
    
    subgraph "Backend [FastAPI]"
        API[REST API]
        AUTH[Auth Middleware]
        PS[Project Service]
        MS[Mock DB Service]
        SSE[SSE Broadcaster]
    end
    
    subgraph "External Services"
        SUPA[Supabase Auth]
        MONGO[(MongoDB)]
    end
    
    UI --> TQ
    TQ --> API
    ES --> SSE
    API --> AUTH
    AUTH --> SUPA
    AUTH --> PS
    PS --> MS
    MS -.-> MONGO
    
    style MONGO stroke-dasharray: 5 5
```

## Project Management Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant Auth as Auth Middleware
    participant PS as Project Service
    participant DB as Database Service
    
    Note over U,DB: View Applicable Projects Flow
    U->>F: Navigate to Projects Dashboard
    F->>A: GET /api/v1/projects
    A->>Auth: Verify JWT Token
    Auth->>Auth: Extract user_id from token
    Auth->>A: User authenticated
    A->>PS: get_user_projects(user_id)
    PS->>DB: query projects (owner or member)
    DB->>PS: Return project list
    PS->>A: Format response
    A->>F: Return projects JSON
    F->>U: Display project cards
    
    Note over U,DB: Delete Project Flow
    U->>F: Click Delete Project
    F->>F: Show confirmation modal
    U->>F: Confirm deletion
    F->>A: DELETE /api/v1/projects/{id}
    A->>Auth: Verify JWT & permissions
    Auth->>PS: check_ownership(project_id, user_id)
    PS->>DB: verify_owner
    
    alt Is Owner
        DB->>PS: Confirmed owner
        PS->>DB: soft_delete_project()
        DB->>PS: Success
        PS->>A: Project deleted
        A->>F: 200 OK with deletion info
        F->>U: Show success message
    else Not Owner
        DB->>PS: Not owner
        PS->>A: Permission denied
        A->>F: 403 Forbidden
        F->>U: Show error message
    else Project Not Found
        DB->>PS: Project not found
        PS->>A: Not found
        A->>F: 404 Not Found
        F->>U: Show error message
    end
```

## Data Model Relationships

```mermaid
erDiagram
    USER ||--o{ PROJECT : owns
    USER ||--o{ PROJECT_MEMBER : participates
    PROJECT ||--o{ PROJECT_MEMBER : has
    PROJECT ||--o{ TASK : contains
    TASK ||--o{ SUBTASK : has
    USER ||--o{ TASK : assigned_to
    
    USER {
        string id PK
        string email
        string name
        string role
        datetime created_at
    }
    
    PROJECT {
        string id PK
        string name
        string description
        string owner_id FK
        boolean is_deleted
        datetime deleted_at
        datetime permanent_deletion_date
        string status
        int version
        datetime created_at
        datetime updated_at
    }
    
    PROJECT_MEMBER {
        string project_id FK
        string user_id FK
        string role
        datetime joined_at
    }
    
    TASK {
        string id PK
        string project_id FK
        string title
        string description
        string assigned_to FK
        string status
        datetime due_date
        datetime created_at
        datetime updated_at
    }
    
    SUBTASK {
        string id PK
        string task_id FK
        string title
        boolean completed
        datetime created_at
    }
```

## Component Architecture

```mermaid
graph LR
    subgraph "Backend Components"
        subgraph "API Layer"
            PE[Project Endpoints]
            TE[Task Endpoints]
            AE[Auth Endpoints]
        end
        
        subgraph "Service Layer"
            PS[Project Service]
            TS[Task Service]
            AS[Auth Service]
        end
        
        subgraph "Data Access Layer"
            PR[Project Repository]
            TR[Task Repository]
            UR[User Repository]
        end
        
        subgraph "Infrastructure"
            MW[Auth Middleware]
            EH[Error Handlers]
            VAL[Validators]
        end
    end
    
    PE --> PS
    TE --> TS
    AE --> AS
    
    PS --> PR
    TS --> TR
    AS --> UR
    
    PE --> MW
    TE --> MW
    
    PE --> VAL
    TE --> VAL
```

## API Request/Response Flow

```mermaid
stateDiagram-v2
    [*] --> Request
    Request --> JWTValidation
    
    JWTValidation --> Authorized: Valid Token
    JWTValidation --> Unauthorized: Invalid Token
    
    Authorized --> PermissionCheck
    PermissionCheck --> Allowed: Has Permission
    PermissionCheck --> Forbidden: No Permission
    
    Allowed --> BusinessLogic
    BusinessLogic --> DataAccess
    DataAccess --> DataValidation
    
    DataValidation --> Success: Valid
    DataValidation --> BadRequest: Invalid
    
    Success --> Response
    BadRequest --> ErrorResponse
    Forbidden --> ErrorResponse
    Unauthorized --> ErrorResponse
    
    Response --> [*]
    ErrorResponse --> [*]
```

## Soft Delete Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Active: Project Created
    Active --> SoftDeleted: Delete Request
    
    SoftDeleted --> Active: Restore (within 30 days)
    SoftDeleted --> Scheduled: After soft delete
    
    Scheduled --> PermanentlyDeleted: After 30 days
    PermanentlyDeleted --> [*]
    
    note right of SoftDeleted
        is_deleted = true
        deleted_at = timestamp
        status = "deleted"
    end note
    
    note right of Scheduled
        permanent_deletion_date set
        Background job monitors
    end note
    
    note right of PermanentlyDeleted
        Record removed from DB
        Cascading delete of tasks
    end note
```

## Testing Strategy

```mermaid
graph TD
    subgraph "Test Pyramid"
        UT[Unit Tests]
        IT[Integration Tests]
        E2E[E2E Tests]
    end
    
    subgraph "Unit Test Coverage"
        UTS[Service Logic]
        UTR[Repository Mocks]
        UTV[Validators]
        UTM[Middleware]
    end
    
    subgraph "Integration Test Coverage"
        ITA[API Endpoints]
        ITD[Database Operations]
        ITAuth[Authentication Flow]
    end
    
    subgraph "Test Scenarios"
        TS1[Owner deletes project]
        TS2[Non-owner attempts delete]
        TS3[Delete non-existent]
        TS4[View own projects]
        TS5[View as member]
        TS6[Pagination tests]
    end
    
    UT --> UTS
    UT --> UTR
    UT --> UTV
    UT --> UTM
    
    IT --> ITA
    IT --> ITD
    IT --> ITAuth
    
    ITA --> TS1
    ITA --> TS2
    ITA --> TS3
    ITA --> TS4
    ITA --> TS5
    ITA --> TS6
```

## Error Handling Matrix

| Scenario | HTTP Status | Error Code | Message |
|----------|------------|------------|---------|
| Invalid JWT | 401 | AUTH_001 | Invalid or expired token |
| No JWT provided | 401 | AUTH_002 | Authorization header missing |
| Not project owner | 403 | PERM_001 | Only project owner can delete |
| Project not found | 404 | PROJ_001 | Project not found |
| Already deleted | 409 | PROJ_002 | Project already deleted |
| Invalid request | 400 | VAL_001 | Invalid request parameters |
| Server error | 500 | SRV_001 | Internal server error |

## Security Considerations

1. **Authentication**: All endpoints require valid JWT tokens from Supabase
2. **Authorization**: Role-based access control (RBAC) with owner/member/admin roles
3. **Data Validation**: Input validation on all endpoints using Pydantic
4. **Rate Limiting**: Implement rate limiting to prevent abuse (future)
5. **Audit Logging**: Track all delete operations with user and timestamp
6. **Soft Delete**: Prevents accidental data loss with 30-day recovery window