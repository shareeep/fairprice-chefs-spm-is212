# Simple JWT Authentication Integration for Projects Service

## What Changes (Simple Version)

### 1. Remove Old Headers
- ❌ No more `X-User-Id` and `X-User-Role` headers
- ✅ Use `Authorization: Bearer <jwt_token>` instead
- The JWT token contains all user info (id, email, role)

### 2. Copy Auth Helper
Simply copy `backend/auth/auth_helper.py` to `backend/projects/auth_helper.py`
- It already has everything we need
- Just need to install PyJWT: `pip install PyJWT==2.8.0`

### 3. Update Data Types
Change user_id from `int` to `str` everywhere (Supabase uses UUID strings):
- In models: `owner_id: str` instead of `owner_id: int`
- In services: `user_id: str` instead of `user_id: int`
- In members: `user_id: str` instead of `user_id: int`

### 4. Update Routes (Simple)
Replace the custom decorators with the ones from auth_helper:

```python
# OLD WAY (remove this)
from middleware.auth import current_user, require_roles

@projects_bp.post("/")
@require_roles({settings.role_manager, settings.role_hr})
def create_project():
    user = current_user()
    # ...

# NEW WAY (use this)
from auth_helper import require_any_role

@projects_bp.post("/")
@require_any_role(['manager', 'hr'])  # Note: lowercase roles
def create_project(user_data):  # user_data passed by decorator
    user_id = user_data['id']  # This is a UUID string
    user_role = user_data['role']  # This is 'hr', 'manager', or 'staff'
    # ...
```

### 5. Role Mapping (Keep it Simple)
- **hr**: Can do everything (view/create/update/delete all projects)
- **manager**: Can create projects and manage their own projects
- **staff**: Can only view projects they're members of

### 6. Environment Variables
Add to `.env`:
```
SUPABASE_JWT_SECRET=your_jwt_secret_here
```

### 7. Shared Auth Import Fallback (recommended)
- Projects prefers using the shared decoder provided by the Auth service when running in Docker.
- The compose file mounts `./auth` at `/app/shared/auth`, enabling import of `shared.auth.supabase_auth.get_user_from_token`.
- In `projects/supabase_auth.py`, the code first tries to import the shared decoder and gracefully falls back to the local decoder in standalone/local development. No configuration changes are needed for this behavior.

## That's It!

The main changes are:
1. Copy auth_helper.py 
2. Change user_id from int to string
3. Replace decorators in routes
4. Add JWT secret to .env

No need for complex middleware rewrites or elaborate migration strategies. The auth_helper.py already does all the JWT validation for us.

## Quick Test
```bash
# Get JWT token from frontend login
# Then test projects API:
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
     http://localhost:5000/api/projects