# Docker Setup for FairPrice SPM Backend Services

This directory contains the containerized backend services for the FairPrice SPM application.

## Services

### Auth Service (Port 5001)
- **Purpose**: Authentication and user management
- **Endpoints**: `/health`, `/api/profile`
- **Dependencies**: Supabase JWT validation
- **Technology**: Flask + PyJWT

### Projects Service (Port 5000)
- **Purpose**: Project management and data operations
- **Dependencies**: Auth service for authentication
- **Technology**: Flask

### Tasks Service (Port 5702)
- **Purpose**: Task management with real-time features
- **Dependencies**: Auth service for authentication  
- **Technology**: Flask + SocketIO

## Quick Start

1. **Copy environment file:**
   ```bash
   cp .env.example .env
   ```

2. **Update environment variables in `.env`:**
   - Set your actual `SUPABASE_JWT_SECRET` from Supabase Dashboard → Settings → API → JWT Secret
   - Update other configuration as needed

3. **Build and run all services:**
   ```bash
   docker-compose up --build
   ```

4. **Run in detached mode:**
   ```bash
   docker-compose up -d
   ```

## Service URLs

- **Auth API**: http://localhost:5001
- **Projects API**: http://localhost:5000  
- **Tasks API**: http://localhost:5702

## Health Checks

Each service has a health endpoint:
- Auth: http://localhost:5001/health
- Projects: http://localhost:5000/health
- Tasks: http://localhost:5702/health

## Development

For development with hot reload:

```bash
# Run specific service with volume mounting for live updates
docker-compose up auth-api

# Or run all services
docker-compose up
```

The services are configured with volume mounting, so code changes will be reflected without rebuilding.

## Environment Variables

### Required for Auth Service:
- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_ANON_KEY`: Supabase anonymous key
- `SUPABASE_JWT_SECRET`: JWT secret from Supabase (required for token validation)

### Optional:
- `AUTH_PORT`: Auth service port (default: 5001)
- `API_PORT`: Projects service port (default: 5000)
- `TASKS_API_PORT`: Tasks service port (default: 5702)
- `CORS_ORIGINS`: Allowed CORS origins (default: http://localhost:5173)

## Troubleshooting

### Service won't start:
1. Check logs: `docker-compose logs [service-name]`
2. Verify environment variables in `.env`
3. Ensure ports are not already in use

### Authentication issues:
1. Verify `SUPABASE_JWT_SECRET` is correctly set
2. Check that frontend is using the same Supabase project
3. Verify CORS origins include your frontend URL

### Database connection issues:
1. Ensure Supabase credentials are correct
2. Check network connectivity
3. Verify service dependencies are running

## Production Deployment

For production:

1. **Update environment variables:**
   - Set `FLASK_DEBUG=False`
   - Use strong `SECRET_KEY`
   - Configure proper CORS origins

2. **Use production build:**
   ```bash
   docker-compose -f docker-compose.yml -f docker-compose.prod.yml up
   ```

3. **Enable HTTPS and proper security headers**

## Architecture

```
Frontend (React) → Auth Service (5001) ← Projects Service (5000)
                                     ← Tasks Service (5702)
                     ↓
                 Supabase (Authentication)
```

The auth service handles all authentication and provides user validation for other services. Projects and tasks services depend on the auth service for user authentication via JWT tokens.
