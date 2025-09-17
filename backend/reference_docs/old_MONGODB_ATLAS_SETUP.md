# MongoDB Atlas Setup Guide

## Step-by-Step Instructions

### 1. Create MongoDB Atlas Account

1. Go to [https://www.mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Click **"Try Free"** or **"Sign In"** if you have an account
3. Sign up with email or Google/GitHub

### 2. Create a Project

1. After signing in, you'll see the Atlas dashboard
2. Click **"New Project"** or **"Create Project"**
3. Name your project: `fairprice-app` (or any name you prefer)
4. Click **"Next"** → **"Create Project"**

### 3. Create a FREE Cluster

1. Click **"Create"** or **"Build a Database"**
2. Choose **"M0 FREE"** tier (perfect for development)
3. Select a **Cloud Provider** (AWS, Google Cloud, or Azure - doesn't matter for free tier)
4. Choose a **Region** (pick one closest to you)
5. Name your cluster: `fairprice-cluster` (or keep default)
6. Click **"Create Cluster"** (takes 2-3 minutes to deploy)

### 4. Create Database User

1. While cluster is creating, you'll see a security quickstart
2. **Create a database user:**
   - Username: `fairprice_user` (or any username you prefer)
   - Password: Click **"Autogenerate Secure Password"** and **COPY IT SOMEWHERE SAFE**
   - Or create your own strong password
3. Click **"Create User"**

### 5. Add Your IP Address

1. **Add IP Address:**
   - For development: Click **"Add My Current IP Address"**
   - Or for easier development: Click **"Allow Access from Anywhere"** (adds 0.0.0.0/0)
2. Click **"Finish and Close"**

### 6. Get Your Connection String

1. Once cluster is ready, click **"Connect"**
2. Choose **"Connect your application"**
3. Select:
   - **Driver:** Python
   - **Version:** 3.12 or later
4. **COPY the connection string** - it looks like:

   ```bash
   mongodb+srv://fairprice_user:<password>@fairprice-cluster.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

### 7. Update Your .env File

1. In your backend folder, copy the environment template:

   ```cmd
   copy .env.example .env
   ```

2. Open `.env` file and update:

   ```env
   # MongoDB Atlas Configuration
   MONGODB_URL=mongodb+srv://fairprice_user:YOUR_ACTUAL_PASSWORD@fairprice-cluster.xxxxx.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DATABASE=fairprice_db
   
   # Supabase Configuration (from your Supabase dashboard)
   SUPABASE_URL=your_supabase_project_url
   SUPABASE_JWT_SECRET=your_supabase_jwt_secret
   
   # Other settings (can keep defaults)
   JWT_SECRET_KEY=your_backend_jwt_secret_key
   JWT_ALGORITHM=HS256
   JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30
   API_V1_STR=/api/v1
   PROJECT_NAME=FairPrice API
   BACKEND_CORS_ORIGINS=["http://localhost:3000","http://localhost:5173","http://localhost:8080"]
   ENVIRONMENT=development
   ```

   **Important:**
   - Replace `YOUR_ACTUAL_PASSWORD` with the password you copied in step 4
   - Replace `fairprice-cluster.xxxxx.mongodb.net` with your actual cluster URL
   - Add your Supabase credentials

### 8. Test the Connection

Run your backend:

```cmd
docker-compose up -d
```

Check if it's working:

- Visit: <http://localhost:8000/docs>
- Check health: <http://localhost:8000/health>

## What Each Part Does

- **Connection String**: Tells your app how to connect to MongoDB Atlas
- **Database User**: Authentication credentials for your app
- **IP Whitelist**: Security feature that controls which IPs can connect
- **Cluster**: The actual MongoDB server running in the cloud

## Important Notes

1. **Free Tier Limits:**
   - 512 MB storage
   - Shared RAM and vCPU
   - No backup (for free tier)
   - Perfect for development!

2. **Security:**
   - Never commit your `.env` file with real passwords
   - The `.env` file is already in `.gitignore`

3. **Database Creation:**
   - Your app will automatically create the `fairprice_db` database
   - Collections (tables) are created when first used

## Troubleshooting

- **Connection fails**: Check IP whitelist and password
- **Authentication error**: Verify username/password in connection string
- **Timeout**: Check if your IP is whitelisted

You're all set! Your backend will now use MongoDB Atlas instead of a local database.
