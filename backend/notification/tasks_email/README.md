# Tasks Email Service (backend/notification/tasks_email/task_email_service.py)

Purpose

Watches the `tasks` collection (change streams) and sends email notifications for task events: new task, status changes, owner changes, and deletions. Also writes notification documents to the `notifications` collection.

Routes

- `GET /health`
  - Purpose: Health check for the tasks-email service.
  - Response: `200` JSON.

- `GET /send_test_email`
  - Purpose: Send a test email using Flask-Mail (uses `TEST_EMAIL_RECIPIENT` or configured `MAIL_USERNAME`).

Key behaviour (watcher)

- `watch_tasks()`:
  - Watches for `insert`, `update`, `delete` operations on `tasks`.
  - For relevant events it:
    - Resolves the list of involved user IDs (owner, creator, assigned users).
    - Fetches user details (email, username) via the Users service (configurable URL).
    - Inserts a notification document in `notifications` and sends emails depending on `notification_settings` (`allowEmailTask`).

Developer notes

- The Users service base URL should be configurable via environment variables (e.g. `USERS_SERVICE_URL`) so the service works in Docker and local dev.
- The watcher depends on MongoDB change-stream pre-and-post images being enabled on the `tasks` collection.

Functions (internal)

- `send_email_notification(email, username, subject, html_content, notification_type)`
  - Purpose: Send HTML emails via Flask-Mail from inside the Flask application context. Logs success/failure and returns a boolean.

- `insert_notification_to_db(user_ids, task_id, task_name, task_status, change_type, additional_info=None, project_id=None)`
  - Purpose: Create a notification document in the `notifications` collection with a generated `notificationId` and timestamps. Returns the inserted id string.

- `is_email_allowed(project_id)`
  - Purpose: Check `notification_settings` to determine whether task-related emails are allowed for a project (defaults to allow when missing).

- `watch_tasks()`
  - Purpose: MongoDB change-stream watcher that responds to task inserts, updates (status or owner changes), and deletes. For each event it resolves involved users, writes notification docs, and sends emails to users whose project settings allow it.

- `send_test_email()`
  - Purpose: HTTP route that sends a one-off test email to verify mail configuration.

