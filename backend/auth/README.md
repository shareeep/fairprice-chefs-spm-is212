# Auth Service (backend/auth/app.py)

This document describes the HTTP routes and internal functions for the Auth service. It follows the same simple structure as `backend/tasks/README.md` so it's quick to scan.

Routes

- `GET /health`
   - Purpose: Health check for the Auth API.
   - Response: JSON with `{ "status": "healthy", "message": "Backend is running" }`.

- `GET /api/profile`
   - Purpose: Return the current authenticated user's profile.
   - Authentication: Requires `Authorization: Bearer <token>` header and one of roles `HR`, `Manager`, `Staff`.
   - Response: `200` with a JSON object containing `{ "profile": { id, email, role, username, team, department, message } }`.
   - Errors: `401` if auth header missing/invalid or token expired; `403` if role not allowed.

Functions (internal)

- `get_user_from_token(token)` (`supabase_auth.py`)
   - Purpose: Decode and validate a Supabase JWT.
   - Args: `token` (str) — JWT string.
   - Returns: `dict` with keys `id`, `email`, `role`, `username`, `team`, `department` on success, otherwise `None`.
   - Notes: Requires `SUPABASE_JWT_SECRET` env var. Returns `None` for invalid or expired tokens.

- `get_authenticated_user()` (`auth_helper.py`)
	- Purpose: Extract JWT from the Flask `request` Authorization header and validate it.
	- Returns: `(user_data, None)` on success, or `(None, flask_response, status_code)` on failure where `flask_response` is a JSON response object and `status_code` is the HTTP status (401).
	- Error responses handled:
		- Missing header -> `(None, jsonify(...), 401)` with `{ "error": "Authorization header missing" }`
		- Bad format -> `(None, jsonify(...), 401)` with `{ "error": "Invalid authorization format. Use: Bearer <token>" }`
		- Missing token -> `(None, jsonify(...), 401)`
		- Invalid/expired token -> `(None, jsonify(...), 401)` with `{ "error": "Invalid or expired token" }`- `require_role(allowed_roles)` (`auth_helper.py`)
   - Purpose: Decorator to enforce role-based access on routes.
   - Usage: `@require_role(['HR', 'Manager'])` above a Flask route. The decorator injects `user_data` as the first function argument.
   - Errors: Returns `401` if auth fails; `403` if user role not in `allowed_roles` with `{ "error": "Access denied. Required roles: ..." }`.

- `Config.validate_config()` (`config.py`)
   - Purpose: Validate that required environment variables are present (e.g., `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`, and a service key).
   - Behavior: Raises `ValueError` listing missing variables. Called at startup in `app.py` when run directly.


Notes

- Environment variables (example): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`), `SUPABASE_JWT_SECRET`, `CORS_ORIGINS`, `AUTH_PORT`.
- Common issues:
   - `401 Invalid or expired token`: verify `SUPABASE_JWT_SECRET` and token expiry.
   - `500` on user list: verify `SUPABASE_SERVICE_KEY` and `SUPABASE_URL` and that the `user_profiles` table exists and is accessible.
- The Supabase client in `app.py` uses the service key for backend DB reads. Keep service keys out of client-side code and secrets stores secure.


Minimal Docker (optional)

Build and run quickly (optional):

```bash
docker build -t auth-service .
docker run -p 5001:5001 --env-file .env auth-service
```

Notes: See `app.py`, `auth_helper.py`, and `supabase_auth.py` for implementation details and exact JSON shapes returned by endpoints.