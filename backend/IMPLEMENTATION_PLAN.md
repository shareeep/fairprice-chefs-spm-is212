# Backend Implementation Plan for Project Management Features

## Overview
This document outlines the implementation plan for two main features:
1. **View Applicable Projects** (SCRUM-23)
2. **Delete Projects** (SCRUM-25)

## Architecture Design

### Project Structure
```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py                 # FastAPI app initialization
│   ├── config.py               # Configuration settings
│   ├── api/
│   │   ├── __init__.py
│   │   ├── v1/
│   │   │   ├── __init__.py
│   │   │   ├── endpoints/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── projects.py # Project endpoints
│   │   │   │   └── auth.py     # Auth endpoints (if needed)
│   │   │   └── api.py          # API router aggregation
│   ├── core/
│   │   ├── __init__.py
│   │   ├── security.py         # JWT & auth utilities
│   │   └── exceptions.py       # Custom exceptions
│   ├── models/
│   │   ├── __init__.py
│   │   ├── project.py          # Project Pydantic models
│   │   └── user.py             # User models
│   ├── services/
│   │   ├── __init__.py
│   │   ├── project_service.py  # Business logic for projects
│   │   └── auth_service.py     # Auth service
│   ├── db/
│   │   ├── __init__.py
│   │   ├── base.py             # Database base classes
│   │   ├── mongodb.py          # MongoDB connection (future)
│   │   └── mock_db.py          # Mock database for testing
│   └── middleware/
│       ├── __init__.py
│       └── auth.py             # JWT authentication middleware
├── tests/
│   ├── __init__.py
│   ├── conftest.py             # Test configuration
│   ├── unit/
│   │   ├── test_project_service.py
│   │   └── test_auth.py
│   └── integration/
│       ├── test_project_endpoints.py
│       └── test_delete_project.py
├── requirements.txt
├── .env.example
└── README.md
```

## API Endpoints Design

### 1. View Applicable Projects (SCRUM-43)

**Endpoint:** `GET /api/v1/projects`

**Headers:**
```
Authorization: Bearer <jwt_token>
```

**Query Parameters:**
- `limit` (optional): Number of projects to return (default: 20)
- `offset` (optional): Pagination offset (default: 0)
- `status` (optional): Filter by status (active/archived)

**Response (200 OK):**
```json
{
  "projects": [
    {
      "id": "project_id_1",
      "name": "Project Alpha",
      "description": "Short description of the project",
      "owner_id": "user_id_1",
      "created_at": "2024-01-15T10:00:00Z",
      "updated_at": "2024-01-20T15:30:00Z",
      "status": "active",
      "member_count": 5,
      "task_count": 12,
      "is_owner": true
    },
    {
      "id": "project_id_2",
      "name": "Project Beta",
      "description": "Another project description",
      "owner_id": "user_id_2",
      "created_at": "2024-01-10T09:00:00Z",
      "updated_at": "2024-01-18T14:20:00Z",
      "status": "active",
      "member_count": 3,
      "task_count": 8,
      "is_owner": false
    }
  ],
  "total": 2,
  "limit": 20,
  "offset": 0
}
```

### 2. Delete Project (SCRUM-48)

**Endpoint:** `DELETE /api/v1/projects/{project_id}`

**Headers:**
```
Authorization: Bearer <jwt_token>
```

**Response (200 OK):**
```json
{
  "message": "Project deleted successfully",
  "project_id": "project_id_1",
  "deleted_at": "2024-01-20T16:00:00Z",
  "permanent_deletion_date": "2024-02-19T16:00:00Z"
}
```

**Error Responses:**

- **403 Forbidden** (SCRUM-49):
```json
{
  "detail": "Only Manager or HR/Admin may delete projects. Managers may only delete projects they own."
}
```

- **404 Not Found** (SCRUM-50):
```json
{
  "detail": "Project not found"
}
```

## Data Models

### Project Model
```python
class Project(BaseModel):
    id: str
    name: str
    description: Optional[str]
    owner_id: str
    member_ids: List[str]
    created_at: datetime
    updated_at: datetime
    is_deleted: bool = False
    deleted_at: Optional[datetime] = None
    deleted_by: Optional[str] = None
    permanent_deletion_date: Optional[datetime] = None
    status: str = "active"  # active, archived, deleted
    version: int = 1  # For optimistic concurrency control
```

### User Context Model
```python
class UserContext(BaseModel):
    user_id: str
    email: str
    role: str  # admin, manager, member
    permissions: List[str]
```

## Delete Strategy (SCRUM-52)

### Hybrid Approach: Soft Delete + Scheduled Hard Delete

1. **Immediate Soft Delete:**
   - Set `is_deleted = True`
   - Set `deleted_at = current_timestamp`
   - Set `deleted_by = user_id`
   - Set `permanent_deletion_date = deleted_at + 30 days`
   - Set `status = "deleted"`

2. **Visibility Rules:**
   - Deleted projects are hidden from all users immediately
   - Admin users can view deleted projects with special flag
   - Deleted projects don't appear in task lists

3. **Scheduled Permanent Deletion:**
   - Background job runs daily
   - Permanently removes projects where `permanent_deletion_date < now()`
   - Cascades deletion to all related data (tasks, comments, etc.)

4. **Recovery Option (Future Enhancement):**
   - Within 30 days, admins can restore soft-deleted projects
   - Restore sets `is_deleted = False` and clears deletion fields

## Authentication & Authorization (SCRUM-49)

### JWT Token Structure
```json
{
  "sub": "user_id",
  "email": "user@example.com",
  "role": "member",
  "exp": 1234567890,
  "iat": 1234567890
}
```

### Permission Policy (RBAC)
- Roles: member, manager, hr, admin
- View Project: member/manager/hr/admin allowed if collaborator
- Delete Project:
  - HR/Admin: allowed for ANY project (override)
  - Manager: allowed only if they are the project owner
  - Member: not allowed
- Edit Project: by product policy (typically owner/manager/hr/admin)
- View Tasks: collaborator visibility (member/manager/hr/admin)

## Mock Database Service (SCRUM-44, SCRUM-51)

```python
class MockProjectRepository:
    """Mock repository for testing without actual database"""
    
    async def get_user_projects(self, user_id: str) -> List[Project]:
        """Get all projects where user is owner or member"""
        pass
    
    async def get_project_by_id(self, project_id: str) -> Optional[Project]:
        """Get single project by ID"""
        pass
    
    async def soft_delete_project(self, project_id: str, user_id: str) -> bool:
        """Soft delete a project"""
        pass
    
    async def is_project_owner(self, project_id: str, user_id: str) -> bool:
        """Check if user is project owner"""
        pass
```

## Testing Strategy

### Unit Tests (SCRUM-53)
1. Test project service methods
2. Test permission checks
3. Test soft delete logic
4. Test JWT token validation

### Integration Tests (SCRUM-45, SCRUM-54)
1. Test GET /projects endpoint with various filters
2. Test DELETE /projects/{id} with valid owner
3. Test DELETE with non-owner (should fail)
4. Test DELETE with non-existent project
5. Test authentication failures
6. Test pagination

### Test Scenarios for Delete (SCRUM-54)
- ✓ Owner successfully deletes project
- ✗ Non-owner attempts to delete (403)
- ✗ Delete non-existent project (404)
- ✗ Delete without authentication (401)
- ✗ Delete already deleted project (409)
- ✓ Admin overrides and deletes any project

## Implementation Phases

### Phase 1: Core Setup (Current - No DB Required)
1. ✅ Create project structure
2. Create FastAPI application
3. Implement JWT authentication middleware
4. Create Pydantic models
5. Implement mock database service
6. Create API endpoints with mock data
7. Write comprehensive tests

### Phase 2: Database Integration (When Schema Available)
1. Implement MongoDB repository
2. Create database indexes
3. Implement change streams for real-time updates
4. Add database migration scripts
5. Update tests with real database

### Phase 3: Advanced Features (Future)
1. Implement project restoration
2. Add audit logging
3. Implement batch operations
4. Add project archiving
5. Implement role-based permissions

## Environment Variables

```env
# JWT Configuration
JWT_SECRET_KEY=your_secret_key_here
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30

# Supabase (for authentication)
SUPABASE_URL=your_supabase_url
SUPABASE_JWT_SECRET=your_supabase_jwt_secret

# MongoDB (when available)
MONGODB_URL=mongodb://localhost:27017
MONGODB_DATABASE=project_management

# Application Settings
API_V1_PREFIX=/api/v1
PROJECT_NAME=FairPrice Project Management
DEBUG=true
SOFT_DELETE_RETENTION_DAYS=30
```

## Next Steps

1. **Immediate Actions (Can do now):**
   - Set up FastAPI project structure
   - Implement authentication middleware
   - Create mock database service
   - Implement API endpoints with mock data
   - Write comprehensive tests
   - Document API with OpenAPI/Swagger

2. **After Database Schema Available:**
   - Implement MongoDB repositories
   - Add database connection management
   - Implement optimistic concurrency control
   - Add change stream listeners
   - Update tests with real database

3. **Future Enhancements:**
   - Add caching layer (Redis)
   - Implement rate limiting
   - Add comprehensive logging
   - Implement metrics collection
   - Add WebSocket support for real-time updates