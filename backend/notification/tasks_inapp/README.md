# Tasks In-App Service (SSE) (backend/notification/tasks_inapp/task_inapp_service.py)

Purpose

Provides real-time in-app notifications (SSE) for task-related events. Watches the `notifications` collection for new task notifications and forwards them to connected clients.

Routes

- `GET /health`
  - Purpose: Health check. Returns active connected user count.

- `GET /debug/users`
  - Purpose: Debug endpoint listing currently connected users and counts.

- `GET /notifications/stream/<user_id>`
  - Purpose: SSE endpoint for streaming notifications to a specific `user_id`.

- `POST /notifications/mark-read`
  - Purpose: Mark a notification as read. Body: `{ "notificationId": "NOTIF-..." }`.

Key behaviour

- `watch_notifications()`:
  - Watches `notifications` collection insert events.
  - Converts dates/ObjectIds to serializable forms and queues the notification payloads to connected user queues if in-app is allowed for the project.

Developer notes

- The service keeps per-user queues in memory; these are lost on restart. Limit queue sizes to protect memory.
- Project-level setting `allowInAppTask` is checked before delivering notifications.

Functions (internal)

- `is_inapp_allowed(project_id)`
  - Purpose: Check `notification_settings` to determine whether in-app task notifications are allowed for a project.

- `health_check()`
  - Purpose: Returns a simple health response and the number of currently connected users.

- `debug_users()`
  - Purpose: Debug helper to list currently connected users and count.

- `notification_stream(user_id)`
  - Purpose: SSE endpoint that yields queued notifications for `user_id`, sends an initial set of unread notifications, and keeps the connection alive.

- `mark_notification_read()`
  - Purpose: HTTP route to mark a notification as read by `notificationId` (POST body expects `notificationId`).

- `watch_notifications()`
  - Purpose: MongoDB watcher that watches `notifications` for insert operations and enqueues payloads for connected users.

- `start_notification_watcher()`
  - Purpose: Starts the watcher in a background thread at module start.

