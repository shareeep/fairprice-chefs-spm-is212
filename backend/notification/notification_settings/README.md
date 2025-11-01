# Notification Settings Service (backend/notification/notification_settings/notification_settings.py)

Purpose

Manage per-project notification settings (flags such as `allowEmailTask`, `allowInAppTask`, `allowEmailComments`, etc.).

Routes

- `GET /health`
  - Purpose: Health check.

- `GET /settings/<user_id>`
  - Purpose: Return notification settings documents owned by `user_id`.
  - Response: `{ "settings": [...] }`.

- `PATCH /settings/<user_id>`
  - Purpose: Create or update notification settings for a specific project owned by `user_id`.
  - Body: JSON containing `project_id` and one or more flag fields among: `allowEmailTask`, `allowInAppTask`, `allowEmailDeadline`, `allowInAppDeadline`, `allowEmailComments`, `allowInAppComments`.
  - Response: `200` with matched/modified/upserted metadata.

Developer notes

- The endpoint uses `upsert=True` when updating settings, so missing documents are created.

Functions (internal)

- `get_settings(user_id)`
  - Purpose: Return a list of notification setting documents owned by `user_id`. Each document contains project flags and metadata.

- `update_settings(user_id)`
  - Purpose: Validate payload (requires `project_id` and at least one flag to set) and apply updates with `upsert=True`. Returns counts and upsert id when applicable.

