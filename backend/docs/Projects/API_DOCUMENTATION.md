# Projects API Documentation

## Base URL
```
http://localhost:5000/api
```

## Authentication
All endpoints require authentication. The user's role is extracted from the JWT token or request headers.

For testing purposes, you can pass:
- Header: `X-User-Id: <numeric_user_id>` (e.g., 12345)
- Header: `X-User-Role: <role>` (staff, manager, hr)

## User ID Format
- User IDs are purely numeric and unique
- Example: `12345`, `67890`, `10001`

## Endpoints

### 1. Create Project
Creates a new project. Only managers and HR/Admin can create projects.

**Endpoint:** `POST /api/projects`

**Headers:**
```
Content-Type: application/json
X-User-Id: 20001
X-User-Role: manager
```

**Request Body:**
```json
{
  "name": "Q4 Marketing Campaign",
  "description": "Marketing campaign for Q4 2024 product launch",
  "status": "active",
  "members": [
    {
      "user_id": 10001,
      "user_name": "John Doe",
      "role": "staff"
    },
    {
      "user_id": 10002,
      "user_name": "Jane Smith",
      "role": "staff"
    }
  ]
}
```

**Success Response (201 Created):**
```json
{
  "success": true,
  "message": "Project created successfully",
  "data": {
    "project_id": "PRJ-ABC123",
    "name": "Q4 Marketing Campaign",
    "description": "Marketing campaign for Q4 2024 product launch",
    "status": "active",
    "owner_id": 20001,
    "owner_name": "Jane Manager",
    "members": [
      {
        "user_id": 10001,
        "user_name": "John Doe",
        "role": "staff",
        "added_date": "2024-01-15T10:00:00Z"
      },
      {
        "user_id": 10002,
        "user_name": "Jane Smith",
        "role": "staff",
        "added_date": "2024-01-15T10:00:00Z"
      }
    ],
    "created_date": "2024-01-15T10:00:00Z",
    "updated_date": "2024-01-15T10:00:00Z"
  }
}
```

**Error Response (403 Forbidden):**
```json
{
  "error": {
    "code": "INSUFFICIENT_PERMISSIONS",
    "message": "Only managers and HR can create projects"
  }
}
```

**Error Response (400 Bad Request):**
```json
{
  "error": {
    "code": "INVALID_REQUEST",
    "message": "Missing required fields: name, description"
  }
}
```

---

### 2. List All Projects
Returns all projects accessible to the user.
- Staff: Only projects they are members of
- Manager: Projects they own or are members of
- HR/Admin: All projects

**Endpoint:** `GET /api/projects`

**Headers:**
```
X-User-Id: 10001
X-User-Role: staff
```

**Query Parameters:**
- `status` (optional): Filter by status (active, completed, on_hold, cancelled)
- `include_deleted` (optional): Include soft-deleted projects (HR only)
- `page` (optional): Page number for pagination (default: 1)
- `limit` (optional): Items per page (default: 20, max: 100)

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "projects": [
      {
        "project_id": "PRJ-ABC123",
        "name": "Q4 Marketing Campaign",
        "description": "Marketing campaign for Q4 2024 product launch",
        "status": "active",
        "owner_id": 20001,
        "owner_name": "Jane Manager",
        "member_count": 5,
        "created_date": "2024-01-15T10:00:00Z",
        "updated_date": "2024-01-15T10:00:00Z"
      },
      {
        "project_id": "PRJ-DEF456",
        "name": "Website Redesign",
        "description": "Complete redesign of company website",
        "status": "in_progress",
        "owner_id": 20002,
        "owner_name": "Bob Manager",
        "member_count": 8,
        "created_date": "2024-01-10T09:00:00Z",
        "updated_date": "2024-01-18T14:30:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 45,
      "pages": 3
    }
  }
}
```

---

### 3. Get Single Project
Returns detailed information about a specific project.

**Endpoint:** `GET /api/projects/{project_id}`

**Headers:**
```
X-User-Id: 10001
X-User-Role: staff
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "project_id": "PRJ-ABC123",
    "name": "Q4 Marketing Campaign",
    "description": "Marketing campaign for Q4 2024 product launch",
    "status": "active",
    "owner_id": 20001,
    "owner_name": "Jane Manager",
    "members": [
      {
        "user_id": 10001,
        "user_name": "John Doe",
        "role": "staff",
        "added_date": "2024-01-15T10:00:00Z"
      },
      {
        "user_id": 10002,
        "user_name": "Sarah Smith",
        "role": "staff",
        "added_date": "2024-01-16T14:30:00Z"
      },
      {
        "user_id": 10003,
        "user_name": "Mike Johnson",
        "role": "staff",
        "added_date": "2024-01-17T09:15:00Z"
      }
    ],
    "task_count": 15,
    "created_date": "2024-01-15T10:00:00Z",
    "updated_date": "2024-01-20T09:15:00Z",
    "created_by": 20001,
    "updated_by": 20001
  }
}
```

**Error Response (404 Not Found):**
```json
{
  "error": {
    "code": "PROJECT_NOT_FOUND",
    "message": "Project with ID PRJ-XYZ999 not found"
  }
}
```

**Error Response (403 Forbidden):**
```json
{
  "error": {
    "code": "ACCESS_DENIED",
    "message": "You don't have permission to view this project"
  }
}
```

---

### 4. Update Project
Updates project details. Only project owner and HR/Admin can update.

**Endpoint:** `PUT /api/projects/{project_id}`

**Headers:**
```
Content-Type: application/json
X-User-Id: 20001
X-User-Role: manager
```

**Request Body:**
```json
{
  "name": "Q4 Marketing Campaign - Updated",
  "description": "Updated description for the marketing campaign",
  "status": "on_hold"
}
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "message": "Project updated successfully",
  "data": {
    "project_id": "PRJ-ABC123",
    "name": "Q4 Marketing Campaign - Updated",
    "description": "Updated description for the marketing campaign",
    "status": "on_hold",
    "updated_date": "2024-01-25T11:30:00Z",
    "updated_by": 20001
  }
}
```

**Error Response (403 Forbidden):**
```json
{
  "error": {
    "code": "INSUFFICIENT_PERMISSIONS",
    "message": "Only project owner or HR can update this project"
  }
}
```

---

### 5. Manage Project Members
Add or remove members from a project.

**Endpoint:** `PATCH /api/projects/{project_id}/members`

**Headers:**
```
Content-Type: application/json
X-User-Id: 20001
X-User-Role: manager
```

**Request Body (Add Members):**
```json
{
  "action": "add",
  "members": [
    {
      "user_id": 10004,
      "user_name": "Mike Johnson",
      "role": "staff"
    },
    {
      "user_id": 10005,
      "user_name": "Lisa Brown",
      "role": "staff"
    }
  ]
}
```

**Request Body (Remove Members):**
```json
{
  "action": "remove",
  "user_ids": [10001, 10002]
}
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "message": "Members updated successfully",
  "data": {
    "project_id": "PRJ-ABC123",
    "added": [10004, 10005],
    "removed": [],
    "current_member_count": 6
  }
}
```

**Error Response (400 Bad Request):**
```json
{
  "error": {
    "code": "INVALID_ACTION",
    "message": "Action must be 'add' or 'remove'"
  }
}
```

**Error Response (404 Not Found):**
```json
{
  "error": {
    "code": "USER_NOT_FOUND",
    "message": "User with ID 99999 not found"
  }
}
```

---

### 6. Delete Project (Soft Delete)
Soft deletes a project and all associated tasks. Project will be permanently deleted after 30 days.

**Endpoint:** `DELETE /api/projects/{project_id}`

**Headers:**
```
X-User-Id: 20001
X-User-Role: manager
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "message": "Project deleted successfully. It will be permanently removed in 30 days.",
  "data": {
    "project_id": "PRJ-ABC123",
    "deletion_date": "2024-01-25T15:00:00Z",
    "permanent_deletion_date": "2024-02-24T15:00:00Z",
    "tasks_deleted": 15
  }
}
```

**Error Response (403 Forbidden):**
```json
{
  "error": {
    "code": "INSUFFICIENT_PERMISSIONS",
    "message": "Only project owner or HR can delete this project"
  }
}
```

**Error Response (404 Not Found):**
```json
{
  "error": {
    "code": "PROJECT_NOT_FOUND",
    "message": "Project with ID PRJ-XYZ999 not found"
  }
}
```

---

### 7. Restore Project (HR/Admin Only)
Restores a soft-deleted project within the 30-day retention period.

**Endpoint:** `POST /api/projects/{project_id}/restore`

**Headers:**
```
X-User-Id: 30001
X-User-Role: hr
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "message": "Project restored successfully",
  "data": {
    "project_id": "PRJ-ABC123",
    "name": "Q4 Marketing Campaign",
    "status": "active",
    "restored_date": "2024-01-26T10:00:00Z",
    "restored_by": 30001
  }
}
```

**Error Response (403 Forbidden):**
```json
{
  "error": {
    "code": "INSUFFICIENT_PERMISSIONS",
    "message": "Only HR/Admin can restore deleted projects"
  }
}
```

**Error Response (400 Bad Request):**
```json
{
  "error": {
    "code": "PROJECT_NOT_DELETED",
    "message": "Project is not deleted and cannot be restored"
  }
}
```

---

## Error Codes Reference

| Code | Description |
|------|-------------|
| `INVALID_REQUEST` | Request body is missing required fields or has invalid format |
| `INSUFFICIENT_PERMISSIONS` | User doesn't have the required role for this operation |
| `ACCESS_DENIED` | User doesn't have access to this specific resource |
| `PROJECT_NOT_FOUND` | The requested project doesn't exist |
| `USER_NOT_FOUND` | The specified user doesn't exist |
| `PROJECT_NOT_DELETED` | Project is not in deleted state |
| `INVALID_ACTION` | The specified action is not valid |
| `DUPLICATE_PROJECT` | A project with this name already exists |
| `INVALID_STATUS` | The specified status is not valid |
| `MEMBER_ALREADY_EXISTS` | User is already a member of this project |
| `CANNOT_REMOVE_OWNER` | Cannot remove the project owner from members |

## Status Values

Valid project status values:
- `active` - Project is currently active
- `completed` - Project has been completed
- `on_hold` - Project is temporarily on hold
- `cancelled` - Project has been cancelled

## Testing Examples

### Example 1: Create a Project (as Manager)
```bash
curl -X POST http://localhost:5000/api/projects \
  -H "Content-Type: application/json" \
  -H "X-User-Id: 20001" \
  -H "X-User-Role: manager" \
  -d '{
    "name": "New Product Launch",
    "description": "Launch campaign for new product line",
    "status": "active",
    "members": [
      {"user_id": 10001, "user_name": "John Doe", "role": "staff"},
      {"user_id": 10002, "user_name": "Jane Smith", "role": "staff"}
    ]
  }'
```

### Example 2: List Projects (as Staff)
```bash
curl -X GET "http://localhost:5000/api/projects?status=active&page=1&limit=10" \
  -H "X-User-Id: 10001" \
  -H "X-User-Role: staff"
```

### Example 3: Update Project (as Owner)
```bash
curl -X PUT http://localhost:5000/api/projects/PRJ-ABC123 \
  -H "Content-Type: application/json" \
  -H "X-User-Id: 20001" \
  -H "X-User-Role: manager" \
  -d '{
    "name": "Updated Project Name",
    "status": "completed"
  }'
```

### Example 4: Add Members to Project
```bash
curl -X PATCH http://localhost:5000/api/projects/PRJ-ABC123/members \
  -H "Content-Type: application/json" \
  -H "X-User-Id: 20001" \
  -H "X-User-Role: manager" \
  -d '{
    "action": "add",
    "members": [
      {"user_id": 10003, "user_name": "Bob Wilson", "role": "staff"}
    ]
  }'
```

### Example 5: Delete Project (as HR)
```bash
curl -X DELETE http://localhost:5000/api/projects/PRJ-ABC123 \
  -H "X-User-Id: 30001" \
  -H "X-User-Role: hr"
```

## Rate Limiting

API endpoints are rate-limited to prevent abuse:
- 100 requests per minute per user for GET endpoints
- 20 requests per minute per user for POST/PUT/PATCH/DELETE endpoints

## Pagination

List endpoints support pagination with the following parameters:
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20, max: 100)

The response includes pagination metadata:
```json
{
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 45,
    "pages": 3
  }
}