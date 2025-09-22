# Project Member Management Refactoring Plan

## Overview
This document outlines the changes required to remove manual member management from projects and prepare for automatic member addition through task assignment.

## Key Requirements
- **Members still exist** (managers or staff) but are added **automatically** when tasks are assigned to them
- **HR users** have admin privileges and can see all projects without being members
- **No frontend changes needed** since the task module isn't implemented yet
- **Task service** (to be developed by teammate) will handle automatic member addition

## Current State
- Projects have a manual member management system with add/remove endpoints
- Members can be added/removed via PATCH /api/projects/{project_id}/members
- Project updates allow changing name, description, and status
- Members are stored with user_id, user_name, role, and added_date

## Desired State
- No manual member management endpoints
- Members are automatically added when tasks are assigned to them
- Project updates only allow changing name and description (not status)
- Members list remains in the project but becomes read-only
- Task service will call a new method to add members when assigning tasks

## Implementation Changes

### 1. Backend Model Changes

#### Remove from `backend/projects/models/project.py`:
- `ProjectMemberUpdate` class (lines 28-39) - Remove this entire class

#### Modify in `backend/projects/models/project.py`:
- `ProjectUpdate` class (lines 22-26):
  ```python
  class ProjectUpdate(BaseModel):
      name: Optional[str] = Field(None, min_length=1, max_length=100)
      description: Optional[str] = Field(None, min_length=0, max_length=500)
      # Remove: status field
  ```

#### Keep in `backend/projects/models/project.py`:
- `ProjectMember` class - This stays as-is for member tracking
- `Project` class - Keep the members field and all member-related properties

### 2. Backend Route Changes

#### Remove from `backend/projects/routes/projects.py`:
- Complete endpoint: `update_project_members` (lines 149-187)
  - Remove the entire PATCH /api/projects/{project_id}/members endpoint

### 3. Backend Service Changes

#### Remove from `backend/projects/services/project_service.py`:
- Method: `update_project_members` (lines 142-170)

#### Add to `backend/projects/services/project_service.py`:
```python
def add_member_if_not_exists(
    self, 
    project_id: str, 
    user_id: int, 
    user_name: str, 
    role: str
) -> bool:
    """
    Add a member to a project if they don't already exist.
    This method is intended to be called by the task service when assigning tasks.
    
    Args:
        project_id: The project ID
        user_id: The user's ID (must be unique)
        user_name: The user's name
        role: The user's role (staff or manager)
    
    Returns:
        True if member was added, False if already exists
    """
    # Check if project exists
    project = self.collection.find_one({"project_id": project_id})
    if not project:
        raise ValueError(f"Project {project_id} not found")
    
    # Check if member already exists
    existing_members = project.get("members", [])
    if any(m["user_id"] == user_id for m in existing_members):
        return False  # Member already exists
    
    # Add new member
    new_member = {
        "user_id": user_id,
        "user_name": user_name,
        "role": role,
        "added_date": datetime.utcnow()
    }
    
    self.collection.update_one(
        {"project_id": project_id},
        {
            "$push": {"members": new_member},
            "$set": {
                "updated_date": datetime.utcnow(),
                "updated_by": user_id
            }
        }
    )
    
    return True
```

### 4. API Documentation Updates

#### Remove from `backend/projects/docs/Projects/API_DOCUMENTATION.md`:
- Section 5: Manage Project Members (lines 256-327)
- Related error codes for member management

#### Update in `backend/projects/docs/Projects/API_DOCUMENTATION.md`:
- Section 4: Update Project
  - Remove status field from request body example
  - Update to show only name and description can be updated

### 5. Test Updates

#### Files to update:
- `backend/projects/tests/test_project_service.py`
  - Remove tests for `update_project_members`
  - Add tests for `add_member_if_not_exists`
  - Update `update_project` tests to exclude status
  
- `backend/projects/tests/test_projects_endpoints.py`
  - Remove tests for PATCH /members endpoint
  - Update PUT tests to exclude status field

## Task Service Integration Guide

### For the teammate implementing the task service:

When a task is assigned to a user, the task service should:

```python
from projects.services.project_service import ProjectService

def assign_task_to_user(task_id: str, project_id: str, user_id: int, user_name: str, user_role: str):
    """
    Example method in task service for assigning a task to a user.
    """
    # Step 1: Assign the task (your task logic here)
    # ...
    
    # Step 2: Add user as project member if not already a member
    try:
        project_service = ProjectService()
        member_added = project_service.add_member_if_not_exists(
            project_id=project_id,
            user_id=user_id,
            user_name=user_name,
            role=user_role  # "staff" or "manager"
        )
        
        if member_added:
            print(f"User {user_id} added to project {project_id}")
        else:
            print(f"User {user_id} already a member of project {project_id}")
            
    except ValueError as e:
        # Handle project not found
        print(f"Error adding member: {e}")
    
    # Step 3: Continue with task assignment
    # ...
```

### Important Notes for Task Service:
1. Always check if the project exists before task assignment
2. User IDs must be unique integers
3. Role must be either "staff" or "manager"
4. The member addition is idempotent - calling it multiple times is safe
5. Members are NOT removed when tasks are unassigned (they stay for history)

## Breaking Changes

### API Breaking Changes:
- PATCH /api/projects/{project_id}/members endpoint removed
- PUT /api/projects/{project_id} no longer accepts status field

### No Frontend Changes Required:
- Frontend remains unchanged since task module isn't implemented yet
- When tasks are implemented, the frontend will show members but won't have add/remove buttons

## Testing Checklist

- [ ] Backend model changes compile without errors
- [ ] PATCH /members endpoint returns 404
- [ ] Project update only accepts name and description
- [ ] add_member_if_not_exists method works correctly
- [ ] add_member_if_not_exists prevents duplicate members
- [ ] Existing projects display members correctly
- [ ] API documentation is updated
- [ ] All tests pass with new behavior

## Summary

This refactoring:
1. **Removes manual member management** while keeping the member tracking system
2. **Simplifies project updates** to only name and description
3. **Prepares for automatic member addition** through task assignment
4. **Maintains backward compatibility** for reading member data
5. **Provides clear integration guide** for the task service developer