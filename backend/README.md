# Backend - Flask Authentication Server

Simple Flask backend with Supabase authentication for the FairPrice Chefs Project Management System.

## Setup

1. **Install Dependencies**
   ```bash
   pip install -r requirements.txt
   ```

2. **Environment Configuration**
   Copy `.env.example` to `.env` and fill in your Supabase credentials:
   ```
   SUPABASE_URL=your_supabase_url
   SUPABASE_ANON_KEY=your_supabase_anon_key
   SUPABASE_JWT_SECRET=your_supabase_jwt_secret
   FLASK_DEBUG=True
   CORS_ORIGINS=http://localhost:5173
   ```

3. **Run the Server**
   ```bash
   python app.py
   ```

Server will start on `http://localhost:5000`

## API Endpoints

- `GET /health` - Health check
- `POST /auth/login` - User login
- `GET /auth/me` - Get current user info (requires JWT token)

## File Structure

```
backend/
├── app.py              # Main Flask application
├── config.py           # Configuration management
├── auth/
│   ├── __init__.py     # Package init
│   └── supabase_auth.py # Supabase authentication logic
├── requirements.txt    # Python dependencies
└── .env               # Environment variables
```