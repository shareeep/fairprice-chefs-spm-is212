# Frontend-Backend Integration Overview

## Architecture Flow

```bash
Frontend (React + Supabase Auth) 
    ↓ JWT Token
Backend (FastAPI + JWT Verification)
    ↓ User Data
MongoDB Atlas (User Storage)
```

## Authentication Flow

### 1. **Frontend Authentication**

- User logs in/registers through Supabase UI components
- Supabase returns a JWT token containing user information
- Frontend stores this token and includes it in API requests

### 2. **API Request Flow**

```javascript
// Frontend sends requests with JWT token
fetch('/api/v1/users/me', {
  headers: {
    'Authorization': `Bearer ${supabaseToken}`
  }
})
```

### 3. **Backend JWT Verification**

- Backend receives request with JWT token in Authorization header
- Middleware verifies token using Supabase JWT secret
- If valid, extracts user info (user ID, email) from token
- Proceeds to handle the API request

### 4. **User Data Sync**

- First API call triggers user sync from Supabase to MongoDB
- MongoDB stores extended user profile data
- Subsequent requests work with MongoDB user data

## Key Components

### Frontend (`src/lib/api.ts`)

```javascript
// API client with automatic token handling
const apiClient = axios.create({
  baseURL: 'http://localhost:8000'
})

// Automatically adds JWT token to requests
apiClient.interceptors.request.use((config) => {
  const token = supabase.auth.getSession()?.access_token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})
```

### Backend Middleware (`app/middleware/auth.py`)

```python
# Verifies JWT token on protected routes
async def verify_supabase_token(token: str):
    # Decodes JWT using Supabase JWT secret
    # Returns user information if valid
    # Raises exception if invalid/expired
```

### User Sync Process

1. **Frontend**: User authenticates with Supabase
2. **Frontend**: Calls `/api/v1/users/sync` with JWT token
3. **Backend**: Verifies JWT and extracts user data
4. **Backend**: Creates/updates user in MongoDB
5. **Backend**: Returns synced user profile

## API Endpoints

| Endpoint | Purpose | Auth Required |
|----------|---------|---------------|
| `POST /api/v1/users/sync` | Sync user from Supabase to MongoDB | Yes |
| `GET /api/v1/users/me` | Get current user profile | Yes |
| `PUT /api/v1/users/me` | Update user profile | Yes |
| `GET /health` | Health check | No |

## Environment Configuration

### Frontend

- `VITE_SUPABASE_URL` - Supabase project URL
- `VITE_SUPABASE_ANON_KEY` - Supabase public API key
- `VITE_API_BASE_URL` - Backend API URL

### Backend

- `SUPABASE_JWT_SECRET` - For verifying JWT tokens from frontend
- `MONGODB_URL` - MongoDB Atlas connection string
- `BACKEND_CORS_ORIGINS` - Allowed frontend domains

## Security Model

- **Frontend**: Supabase handles user authentication and session management
- **JWT Token**: Contains user identity, signed by Supabase
- **Backend**: Verifies token signature using shared secret
- **Database**: Only stores user profile data, no authentication credentials
- **CORS**: Backend only accepts requests from configured frontend domains

## Data Flow Example

1. User logs in on frontend → Supabase returns JWT
2. Frontend calls `syncUser()` → Backend verifies JWT → User created in MongoDB
3. Frontend navigates to dashboard → Calls `getUserProfile()` → Backend returns MongoDB user data
4. User updates profile → Frontend calls `updateProfile()` → Backend updates MongoDB

This design separates authentication (Supabase) from application data (MongoDB), while maintaining security through JWT verification.
