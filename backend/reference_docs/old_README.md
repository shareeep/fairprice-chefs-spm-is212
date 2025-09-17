# FairPrice Backend

A FastAPI backend service that integrates with Supabase authentication and MongoDB database.

## Features

- **Supabase Authentication Integration**: Validates JWT tokens from Supabase
- **MongoDB Integration**: Async database operations with Motor
- **User Management**: Sync users from Supabase to MongoDB
- **CORS Support**: Configured for frontend integration
- **Health Monitoring**: Health check endpoint for service monitoring
- **Docker Support**: Easy deployment with Docker Compose

## 🚀 Quick Start with Docker (Recommended)

1. **Copy environment variables:**

   ```cmd
   copy .env.example .env
   ```

2. **Fill in your Supabase credentials in `.env`:**
   - `SUPABASE_URL`: Your Supabase project URL
   - `SUPABASE_JWT_SECRET`: Your Supabase JWT secret

3. **Start the backend with Docker:**

   ```cmd
   docker-compose up -d
   ```

That's it! Your backend will be running at `http://localhost:8000`

## What's Included in Docker Setup

- **FastAPI Backend**: Runs on port 8000
- **MongoDB Database**: Runs on port 27017
- **Auto-initialization**: Database and collections are created automatically
- **Hot Reload**: Code changes are reflected automatically during development

### Prerequisites

- Python 3.8+
- MongoDB (local installation or MongoDB Atlas)
- Supabase account (for authentication)

### Installation

1. **Navigate to the backend directory:**

   ```bash
   cd backend
   ```

2. **Create a virtual environment:**

   ```bash
   python -m venv venv
   
   # On Windows
   venv\Scripts\activate
   
   # On macOS/Linux
   source venv/bin/activate
   ```

3. **Install dependencies:**

   ```bash
   pip install -r requirements.txt
   ```

### Configuration

1. **Set up environment variables:**

   Copy the `.env` file and update the values:

   ```env
   # MongoDB Configuration
   MONGODB_URL=mongodb://localhost:27017
   MONGODB_DATABASE=fairprice_db
   
   # Supabase Configuration (get from your Supabase project)
   SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_JWT_SECRET=your-jwt-secret-here
   
   # JWT Configuration (generate a secure key)
   JWT_SECRET_KEY=your-jwt-secret-key-here
   JWT_ALGORITHM=HS256
   JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30
   
   # API Configuration
   API_V1_STR=/api/v1
   PROJECT_NAME=FairPrice API
   BACKEND_CORS_ORIGINS=["http://localhost:3000","http://localhost:5173","http://localhost:8080"]
   
   # Environment
   ENVIRONMENT=development
   ```

2. **Get Supabase JWT Secret:**

   In your Supabase dashboard:
   - Go to **Settings** → **API**
   - Copy the **JWT Secret** (not the anon key)
   - Use this value for `SUPABASE_JWT_SECRET`

### Running the Server

1. **Start MongoDB** (if running locally):

   ```bash
   # On Windows (if installed as service)
   net start MongoDB
   
   # On macOS (with Homebrew)
   brew services start mongodb-community
   
   # On Linux
   sudo systemctl start mongod
   ```

2. **Run the FastAPI server:**

   ```bash
   python run.py
   ```

   Or using uvicorn directly:

   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```

3. **Access the API:**
   - API Documentation: <http://localhost:8000/docs>
   - API Root: <http://localhost:8000>
   - Health Check: <http://localhost:8000/api/v1/health>

## 📁 Project Structure

```bash
backend/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI application entry point
│   ├── config.py            # Configuration settings
│   ├── database.py          # MongoDB connection and setup
│   ├── models/
│   │   ├── __init__.py
│   │   └── user.py          # User data models
│   ├── routers/
│   │   ├── __init__.py
│   │   ├── users.py         # User-related endpoints
│   │   └── health.py        # Health check endpoints
│   ├── services/
│   │   ├── __init__.py
│   │   └── user_service.py  # User business logic
│   └── middleware/
│       ├── __init__.py
│       └── auth.py          # Supabase JWT authentication
├── .env                     # Environment variables
├── requirements.txt         # Python dependencies
├── run.py                   # Server startup script
└── README.md               # This file
```

## 🔐 Authentication Flow

The backend integrates with your existing Supabase authentication:

1. **Frontend authenticates with Supabase** (already working)
2. **Frontend sends requests with JWT token** in Authorization header
3. **Backend verifies JWT token** using Supabase JWT secret
4. **Backend creates/updates user** in MongoDB if needed
5. **Backend serves protected endpoints** based on user authentication

### Key Endpoints

- `POST /api/v1/users/sync` - Sync user data from Supabase to MongoDB
- `GET /api/v1/users/me` - Get current user profile
- `PUT /api/v1/users/me` - Update current user profile
- `GET /api/v1/health` - Health check
- `GET /api/v1/health/db` - Database connectivity check

## 🔧 API Usage Examples

### 1. Sync User Data (First-time setup)

After user logs in with Supabase, call this endpoint to create/update user in MongoDB:

```javascript
// Frontend JavaScript
const token = 'your-supabase-jwt-token'

const response = await fetch('http://localhost:8000/api/v1/users/sync', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
})

const userData = await response.json()
console.log('User synced:', userData)
```

### 2. Get User Profile

```javascript
const response = await fetch('http://localhost:8000/api/v1/users/me', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
})

const userProfile = await response.json()
```

### 3. Update User Profile

```javascript
const response = await fetch('http://localhost:8000/api/v1/users/me', {
  method: 'PUT',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    full_name: 'Updated Name'
  })
})
```

## 🗄️ Database Schema

### Users Collection

```javascript
{
  "_id": ObjectId("..."),
  "supabase_id": "uuid-from-supabase",
  "email": "user@example.com",
  "full_name": "User Name",
  "is_active": true,
  "created_at": ISODate("..."),
  "updated_at": ISODate("...")
}
```

## 🔍 Development

### Adding New Features

1. **Create Models** in `app/models/`
2. **Create Services** in `app/services/`
3. **Create Routers** in `app/routers/`
4. **Register Routers** in `app/main.py`

### Testing

```bash
# Install test dependencies
pip install pytest pytest-asyncio httpx

# Run tests (when test files are created)
pytest
```

### Database Management

#### View Collections

```bash
# Connect to MongoDB
mongo

# Use your database
use fairprice_db

# Show collections
show collections

# View users
db.users.find().pretty()
```

## 🐛 Troubleshooting

### Common Issues

1. **MongoDB Connection Issues:**
   - Ensure MongoDB is running
   - Check the `MONGODB_URL` in your `.env` file
   - For MongoDB Atlas, ensure IP whitelist is configured

2. **JWT Verification Fails:**
   - Verify `SUPABASE_JWT_SECRET` is correct
   - Check that the JWT token is being sent in the Authorization header
   - Ensure token hasn't expired

3. **CORS Issues:**
   - Update `BACKEND_CORS_ORIGINS` in `.env` to include your frontend URL
   - Restart the server after changing environment variables

4. **Import Errors:**
   - Ensure virtual environment is activated
   - Run `pip install -r requirements.txt`

### Logs

The application logs to console. For production, consider configuring file-based logging.

## 🚀 Deployment

### Docker (Optional)

Create a `Dockerfile`:

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Production Considerations

1. **Environment Variables:** Use secure methods to manage production secrets
2. **Database:** Use MongoDB Atlas or a managed MongoDB service
3. **Logging:** Configure structured logging
4. **Monitoring:** Add health checks and monitoring
5. **Rate Limiting:** Implement rate limiting for API endpoints

## 📚 Next Steps

1. **Add Business Logic:** Implement your app-specific features
2. **Database Indexes:** Add indexes for better query performance
3. **Caching:** Implement Redis caching for frequently accessed data
4. **Background Tasks:** Add Celery for background job processing
5. **API Documentation:** Enhance OpenAPI documentation with examples
6. **Testing:** Add comprehensive test coverage

---

Happy coding! 🎉
