# Projects CRUD Implementation Plan

## Overview
This document outlines the complete implementation plan for Projects CRUD functionality using Flask and MongoDB with role-based access control.

## Technology Stack
- **Backend Framework**: Flask
- **Database**: MongoDB (Atlas)
- **Authentication**: Role-based middleware (Supabase handled externally)
- **Testing**: pytest, unittest
- **Environment**: Python 3.11+

## Project Structure
```
backend/
├── app.py                      # Main Flask application
├── config.py                   # Configuration settings
├── requirements.txt            # Python dependencies
├── Dockerfile                  # Docker container configuration
├── .dockerignore              # Files to exclude from Docker
├── .env                        # Environment variables
├── .env.example               # Example environment variables
├── models/
│   ├── __init__.py
│   └── project.py             # Project model and schema
├── routes/
│   ├── __init__.py
│   └── projects.py            # Project routes/endpoints
├── middleware/
│   ├── __init__.py
│   └── auth.py                # Authentication/authorization middleware
├── services/
│   ├── __init__.py
│   ├── project_service.py     # Business logic for projects
│   └── cleanup_service.py     # Automated deletion service
├── utils/
│   ├── __init__.py
│   ├── db.py                  # Database connection utilities
│   └── validators.py          # Input validation utilities
├── tests/
│   ├── __init__.py
│   ├── test_projects.py       # Unit tests
│   ├── test_integration.py    # Integration tests
│   └── fixtures/              # Test data and fixtures
└── docs/
    ├── API_DOCUMENTATION.md   # API endpoints documentation
    ├── DOCKER_SETUP_GUIDE.md  # Docker installation and usage
    └── PROJECTS_IMPLEMENTATION_PLAN.md

docker-compose.yml              # Docker Compose configuration
docker-compose.prod.yml         # Production Docker configuration
```

## MongoDB Schema Design

### Projects Collection
```javascript
{
  "_id": ObjectId,
  "project_id": String,           // Unique identifier (e.g., "PRJ-ABC123")
  "name": String,                  // Project name
  "description": String,           // Project description
  "status": String,                // "active", "completed", "on_hold", "cancelled"
  "owner_id": Number,              // Numeric User ID of the manager who created it
  "owner_name": String,            // Name of the owner (denormalized for display)
  "members": [                     // Array of project members
    {
      "user_id": Number,         // Numeric User ID
      "user_name": String,
      "role": String,            // "manager", "staff"
      "added_date": Date
    }
  ],
  "created_date": Date,
  "updated_date": Date,
  "deleted": Boolean,              // Soft delete flag
  "deletion_date": Date,           // When soft deleted
  "permanent_deletion_date": Date, // Scheduled permanent deletion (30 days later)
  "created_by": Number,            // Numeric User ID who created
  "updated_by": Number             // Numeric User ID who last updated
}
```

### Tasks Collection (Reference)
```javascript
{
  "_id": ObjectId,
  "task_id": String,
  "project_id": String,  // Reference to project
  // ... other task fields
}
```

## API Endpoints

### 1. Create Project
- **Endpoint**: `POST /api/projects`
- **Access**: Manager, HR/Admin only
- **Request Body**:
```json
{
  "name": "Project Name",
  "description": "Project Description",
  "status": "active",
  "members": [12345, 67890]  // Numeric user IDs
}
```
- **Response**: 201 Created

### 2. List Projects
- **Endpoint**: `GET /api/projects`
- **Access**: All authenticated users
- **Query Parameters**: 
  - `status`: Filter by status
  - `include_deleted`: Include soft-deleted projects (HR/Admin only)
- **Response**: 200 OK with projects array (filtered by user's access)

### 3. Get Single Project
- **Endpoint**: `GET /api/projects/{project_id}`
- **Access**: Project members, owner, HR/Admin
- **Response**: 200 OK with project details

### 4. Update Project
- **Endpoint**: `PUT /api/projects/{project_id}`
- **Access**: Project owner, HR/Admin
- **Request Body**:
```json
{
  "name": "Updated Name",
  "description": "Updated Description",
  "status": "completed"
}
```
- **Response**: 200 OK

### 5. Add/Remove Members
- **Endpoint**: `PATCH /api/projects/{project_id}/members`
- **Access**: Project owner, HR/Admin
- **Request Body**:
```json
{
  "action": "add" | "remove",
  "user_ids": [12345, 67890]  // Numeric user IDs
}
```
- **Response**: 200 OK

### 6. Delete Project (Soft Delete)
- **Endpoint**: `DELETE /api/projects/{project_id}`
- **Access**: Project owner, HR/Admin
- **Response**: 200 OK
- **Behavior**: 
  - Marks project as deleted
  - Sets deletion_date and permanent_deletion_date (30 days later)
  - Deletes all associated tasks

### 7. Restore Project (Within 30 days)
- **Endpoint**: `POST /api/projects/{project_id}/restore`
- **Access**: HR/Admin only
- **Response**: 200 OK

## Role-Based Access Control (RBAC)

### Roles and Permissions
| Role | Create | Read Own | Read All | Update Own | Update All | Delete Own | Delete All | Add/Remove Members |
|------|--------|----------|----------|------------|------------|------------|------------|-------------------|
| Staff | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Manager | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ | ✅ (own projects) |
| HR/Admin | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

## Implementation Steps

### Phase 1: Setup and Configuration
1. Set up Flask application structure
2. Configure MongoDB connection
3. Set up environment variables
4. Create base models and utilities

### Phase 2: Core CRUD Implementation
1. Implement Project model with validation
2. Create authentication middleware
3. Implement CREATE endpoint
4. Implement READ endpoints (list and single)
5. Implement UPDATE endpoint
6. Implement DELETE endpoint with soft delete

### Phase 3: Advanced Features
1. Implement member management endpoints
2. Create automated cleanup service for 30-day deletion
3. Add project restoration capability
4. Implement comprehensive error handling

### Phase 4: Testing
1. Write unit tests for each endpoint
2. Create integration tests
3. Set up test fixtures and mock data
4. Test role-based access control

### Phase 5: Documentation and Deployment
1. Create API documentation
2. Write setup instructions
3. Create seed data scripts
4. Prepare for deployment

## Error Handling

### Standard Error Responses
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {}
  }
}
```

### HTTP Status Codes
- 200: Success
- 201: Created
- 400: Bad Request
- 401: Unauthorized
- 403: Forbidden
- 404: Not Found
- 409: Conflict
- 500: Internal Server Error

## Testing Strategy

### Unit Tests
- Test each endpoint with valid/invalid inputs
- Test role-based access control
- Test data validation
- Test error handling

### Integration Tests
- Test complete workflows
- Test database operations
- Test soft delete and restoration
- Test automated cleanup

### Test Data
Create test users with different roles (using numeric IDs):
- User ID `10001`: Staff role (test_staff_1)
- User ID `20001`: Manager role (test_manager_1)
- User ID `30001`: HR/Admin role (test_hr_1)

## Security Considerations
1. Input validation on all endpoints
2. SQL injection prevention (using MongoDB's built-in protection)
3. Role verification on every request
4. Audit logging for sensitive operations
5. Rate limiting on API endpoints

## Performance Considerations
1. Index on frequently queried fields (project_id, owner_id, members.user_id)
2. Pagination for list endpoints
3. Caching for frequently accessed data
4. Efficient query optimization

## Monitoring and Logging
1. Log all CRUD operations
2. Monitor API response times
3. Track error rates
4. Set up alerts for critical failures

## Docker Configuration

### Development Environment
- Flask app with hot reload
- MongoDB with persistent volume
- Network isolation
- Environment variable configuration

### Production Environment
- Gunicorn WSGI server
- MongoDB with authentication
- Health checks
- Resource limits
- Automated backups

## Deployment

### Local Development
```bash
docker-compose up --build
```

### Production
```bash
docker-compose -f docker-compose.prod.yml up -d
```

## Future Enhancements
1. Project templates
2. Project archiving
3. Bulk operations
4. Project duplication
5. Advanced search and filtering
6. Project analytics and reporting
7. Real-time updates with WebSockets
8. Advanced role management