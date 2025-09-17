# FairPrice - Complete Full-Stack Application

A modern full-stack application with React frontend, FastAPI backend, and MongoDB database, featuring Supabase authentication.

## 🏗️ Architecture Overview

```bash
Frontend (React + Vite)     Backend (FastAPI)        Database
├── Supabase Auth      ←→   ├── JWT Verification  ←→  MongoDB Atlas
├── User Management         ├── User Sync              ├── Users Collection
├── API Integration         ├── CRUD Operations        └── Future Collections
└── UI Components           └── Health Checks
```

## 🔄 Frontend-Backend Integration

### Authentication Flow

```bash
Frontend (React + Supabase Auth) 
    ↓ JWT Token
Backend (FastAPI + JWT Verification)
    ↓ User Data
MongoDB Atlas (User Storage)
```

### How It Works

1. **Frontend Authentication**
   - User logs in/registers through Supabase UI components
   - Supabase returns a JWT token containing user information
   - Frontend stores this token and includes it in API requests

2. **API Request Flow**

   ```javascript
   // Frontend sends requests with JWT token
   fetch('/api/v1/users/me', {
     headers: {
       'Authorization': `Bearer ${supabaseToken}`
     }
   })
   ```

3. **Backend JWT Verification**
   - Backend receives request with JWT token in Authorization header
   - Middleware verifies token using Supabase JWT secret
   - If valid, extracts user info (user ID, email) from token
   - Proceeds to handle the API request

4. **User Data Sync**
   - First API call triggers user sync from Supabase to MongoDB
   - MongoDB stores extended user profile data
   - Subsequent requests work with MongoDB user data

### Security Model

- **Frontend**: Supabase handles user authentication and session management
- **JWT Token**: Contains user identity, signed by Supabase
- **Backend**: Verifies token signature using shared secret
- **Database**: Only stores user profile data, no authentication credentials
- **CORS**: Backend only accepts requests from configured frontend domains

## 🚀 Complete Setup Instructions

### Step 1: Frontend Setup (Already Complete)

Your React frontend with Supabase authentication is already working! ✅

### Step 2: Backend Setup

1. **Navigate to backend directory:**

   ```bash
   cd backend
   ```

2. **Create and activate virtual environment:**

   ```bash
   # Create virtual environment
   python -m venv venv
   
   # Activate it (Windows)
   venv\Scripts\activate
   
   # Or on macOS/Linux
   source venv/bin/activate
   ```

3. **Install Python dependencies:**

   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables:**

   Update `backend/.env` with your actual values:

   ```env
   # MongoDB Configuration
   MONGODB_URL=mongodb://localhost:27017
   MONGODB_DATABASE=fairprice_db
   
   # Supabase Configuration (IMPORTANT!)
   SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_JWT_SECRET=your-jwt-secret-here
   
   # JWT Configuration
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

   **🔑 How to get your Supabase JWT Secret:**
   1. Go to your Supabase Dashboard
   2. Select your project
   3. Go to **Settings** → **API**
   4. Copy the **JWT Secret** (NOT the anon key)
   5. Paste it as `SUPABASE_JWT_SECRET`

### Step 3: Database Setup

#### Option A: Local MongoDB

1. **Install MongoDB locally:**
   - **Windows:** Download from [MongoDB Community Server](https://www.mongodb.com/try/download/community)
   - **macOS:** `brew install mongodb-community`
   - **Linux:** Follow [official installation guide](https://docs.mongodb.com/manual/installation/)

2. **Start MongoDB:**

   ```bash
   # Windows (if installed as service)
   net start MongoDB
   
   # macOS
   brew services start mongodb-community
   
   # Linux
   sudo systemctl start mongod
   ```

#### Option B: MongoDB Atlas (Cloud)

1. **Create free MongoDB Atlas cluster:**
   - Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
   - Create account and free cluster
   - Get connection string

2. **Update MONGODB_URL in backend/.env:**

   ```env
   MONGODB_URL=mongodb+srv://username:password@cluster.mongodb.net/fairprice_db?retryWrites=true&w=majority
   ```

### Step 4: Start the Backend

```bash
cd backend
python run.py
```

Backend will start at: <http://localhost:8000>

### Step 5: Test the Integration

1. **Start your frontend** (if not already running):

   ```bash
   cd .. # Go back to project root
   bun run dev
   ```

2. **Login to your app** at <http://localhost:5173>

3. **Check the Dashboard** - you should now see:
   - ✅ Supabase user information
   - 🔄 Backend user sync functionality
   - 🔄 Profile update form
   - 🔄 Backend health check

## 🧪 Testing the Integration

### Test 1: User Sync

1. Login to your frontend
2. Go to Dashboard
3. Click "Sync User Data" if not automatically synced
4. You should see backend user information appear

### Test 2: Profile Update

1. Enter your full name in the "Update Profile" form
2. Click "Update Profile"
3. Your profile should update in both frontend and backend

### Test 3: Backend Health

1. Click "Check Backend Health"
2. Should show ✅ for both API and Database status

### Test 4: Direct API Testing

Visit <http://localhost:8000/docs> to see the interactive API documentation.

## 📊 API Endpoints

| Endpoint | Method | Description | Authentication |
|----------|---------|-------------|----------------|
| `/` | GET | API root info | No |
| `/api/v1/health` | GET | Health check | No |
| `/api/v1/health/db` | GET | Database health | No |
| `/api/v1/users/sync` | POST | Sync user from Supabase | Yes |
| `/api/v1/users/me` | GET | Get current user | Yes |
| `/api/v1/users/me` | PUT | Update current user | Yes |
| `/api/v1/users/` | GET | List all users | Yes |
| `/api/v1/users/{id}` | GET | Get user by ID | Yes |

## 🔧 Troubleshooting

### Common Issues

1. **"Import could not be resolved" errors:**
   - These are expected until you install the Python dependencies
   - Run `pip install -r requirements.txt` in the backend directory

2. **MongoDB connection fails:**

   ```bash
   Could not connect to MongoDB
   ```

   - Ensure MongoDB is running
   - Check `MONGODB_URL` in `.env`
   - For Atlas, check connection string and IP whitelist

3. **JWT verification fails:**

   ```bash
   Could not validate credentials
   ```

   - Verify `SUPABASE_JWT_SECRET` is correct
   - Check that you're using the JWT Secret, not the anon key
   - Ensure the token is being sent in Authorization header

4. **CORS errors:**

   ```bash
   Access to fetch blocked by CORS policy
   ```

   - Update `BACKEND_CORS_ORIGINS` in backend/.env
   - Include your frontend URL (e.g., "<http://localhost:5173>")
   - Restart backend server

5. **"User not found in database" error:**
   - This is expected for first-time users
   - Click "Sync User Data" button
   - Or the sync should happen automatically

### Database Inspection

```bash
# Connect to MongoDB
mongo

# Use your database
use fairprice_db

# Check collections
show collections

# View users
db.users.find().pretty()
```

## 🎯 What You've Built

✅ **Complete Authentication System:**

- Supabase handles auth on frontend
- FastAPI verifies JWT tokens on backend
- Automatic user sync between systems

✅ **Full-Stack Integration:**

- React frontend with TypeScript
- FastAPI backend with async support
- MongoDB for data persistence

✅ **User Management:**

- User profiles stored in MongoDB
- Profile updates sync across systems
- JWT-based authorization

✅ **Health Monitoring:**

- API health checks
- Database connectivity monitoring
- Error handling and reporting

## 🚀 Next Steps

Now that your foundation is solid, you can:

1. **Add Business Logic:**
   - Create product models
   - Add price comparison features
   - Implement search functionality

2. **Enhance Security:**
   - Add rate limiting
   - Implement role-based access
   - Add input validation

3. **Scale the Application:**
   - Add Redis caching
   - Implement background tasks
   - Add real-time features

4. **Deploy to Production:**
   - Use Docker containers
   - Deploy to cloud platforms
   - Set up CI/CD pipelines

## 📚 Additional Resources

- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [MongoDB Python Driver](https://pymongo.readthedocs.io/)
- [Supabase Documentation](https://supabase.com/docs)
- [React TypeScript](https://react-typescript-cheatsheet.netlify.app/)

---

🎉 **Congratulations!** You now have a complete full-stack application with authentication, user management, and database integration!
