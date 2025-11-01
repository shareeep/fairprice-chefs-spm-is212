# Notification Center (backend/notification/notification_center/notification_center.py)

Purpose

API for reading notifications from the `notifications` collection. Returns unread/read notifications and allows marking notifications as read.

Routes

- `GET /health`
  - Purpose: Health check. Returns `status: healthy`.

- `GET /notifications/<user_id>`
  - Purpose: Return unread notifications for `user_id`.
  - Query: Searches `users`, `users_involved`, and `mentioned_users` fields for the user ID and `isRead: False`.
  - Response: JSON containing `task_notifications`, `comment_notifications`, and `total` count.

- `GET /notifications/<user_id>/read`
  - Purpose: Return read notifications for `user_id` (same query shape but `isRead: True`).

- `POST /notifications/mark-read`
  - Purpose: Mark a notification as read.
  - Body: `{ "notificationId": "NOTIF-..." }`.
  - Response: `200` on success or `404` if not found.

Developer notes

- Returns notifications sorted by `createdAt` descending. The service relies on MongoDB indexes for efficient queries in production.

Functions (internal)

- `get_user_notifications(user_id)`
  - Purpose: Query the `notifications` collection for unread notifications involving `user_id` (searches `users`, `users_involved`, and `mentioned_users`). Splits results into `task_notifications` and `comment_notifications` based on `changeType`.

- `get_read_notifications(user_id)`
  - Purpose: Same as above but filters for `isRead: True` to return already-read notifications.

- `mark_notification_read()`
  - Purpose: Accept a POST with `notificationId` and set `isRead: True` and update timestamp. Returns 404 if not found.

