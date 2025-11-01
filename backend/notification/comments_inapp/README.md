# Comments In-App Service (SSE) (backend/notification/comments_inapp/comments_inapp_service.py)

Purpose

Provides Server-Sent Events (SSE) streams to deliver real-time in-app comment notifications to connected users. Also watches the `notifications` collection for comment-type notifications and queues them for connected users.

Routes

- `GET /health`
  - Purpose: Health check for the comments SSE listener.
  - Response: `200` with `{ "status": "healthy", "service": "comments-notification-listener-sse", "active_users": <count> }`.

- `GET /comments/stream/<user_id>`
  - Purpose: SSE endpoint; upgrades the connection and streams notification events for the given `user_id`.
  - Path params: `user_id` (string)
  - Behavior: Maintains an in-memory queue per connected user and yields events as JSON payloads.

Key behaviour

- `watch_comment_notifications()` (change-stream watcher):
  - Watches the `notifications` collection for inserts of comment-type notifications (changeType `new_comment`, `mention`).
  - For each insert, resolves which users should receive the event and enqueues the payload for any connected user streams.

Developer notes

- The service stores per-user queues in memory; reconnects clear the queue for that user. Keep-alive heartbeats are emitted.
- Project-level setting `allowInAppComments` is checked before sending events for a project.

Functions (internal)

- `is_inapp_allowed(project_id)`
  - Purpose: Check `notification_settings` to determine whether in-app comment notifications are allowed for a project.

- `comments_stream(user_id)`
  - Purpose: HTTP route that upgrades the connection to SSE and yields queued events for `user_id`. Manages the per-user in-memory queue and heartbeats.

- `_resolve_project_id_from_task(task_id)`
  - Purpose: Helper that queries the `tasks` collection to retrieve the `project` associated with a task id.

- `watch_comment_notifications()`
  - Purpose: Change-stream watcher on `notifications` that enqueues comment-related notifications to connected users' queues.

- `start_comment_watcher()`
  - Purpose: Starts the watcher in a background daemon thread when the module runs as main.

