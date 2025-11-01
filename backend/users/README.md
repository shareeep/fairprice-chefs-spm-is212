# Users Service (backend/users/users.py)

Purpose

Provides user lookup and management via Supabase (used as the canonical user store).

Routes

- `GET /get_users`
  - Purpose: Return a list of users from the `user_profiles` table.
  - Query params (optional): `currentUserRole`, `currentUserId` to filter results.
  - Response: `200` with a JSON array of users, or an empty array if none.

- `GET /get_user/<user_id>`
  - Purpose: Return the profile for a single user by `user_id`.
  - Path params: `user_id` (string)
  - Response: `200` with the user object, `404` if not found.

- `GET /get_all_users`
  - Purpose: Return all user profiles.
  - Response: `200` with a JSON array of users.

- `POST /create_user`
  - Purpose: Create a new user (creates a Supabase Auth user and inserts a `user_profiles` row).
  - Body: JSON with `email`, `username`, `role`, `department`, `team`.
  - Response: `201` with new user id & details, or error codes for validation/failure.

Developer notes

- The service relies on Supabase client credentials (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) read from environment variables.
- `create_user` uses Supabase Auth admin API to create the auth user, then inserts profile data; on profile insert failure it attempts to rollback the auth user.

Functions (internal)

- `get_users()`
  - Purpose: Fetches user profiles from Supabase `user_profiles` table. Optional query params `currentUserRole` and `currentUserId` allow filtering staff users or excluding the current user.

- `get_user(user_id)`
  - Purpose: Query Supabase for a single user profile by `user_id`. Returns `404` if not found.

- `get_all_users()`
  - Purpose: Return all user profiles from `user_profiles` table.

- `create_user()`
  - Purpose: Validate input, create a Supabase Auth user (admin), insert a `user_profiles` row, and return the created user id and temp password. Attempts to rollback auth user if profile creation fails.

