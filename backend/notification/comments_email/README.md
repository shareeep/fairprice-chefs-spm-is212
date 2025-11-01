# Comments Email Service (backend/notification/comments_email/comments_email_service.py)

Purpose

Listens to comment inserts (via MongoDB change streams) and sends email notifications for new comments and mentions. Also stores comment notifications in the `notifications` collection.

Key behaviour

- `watch_comments()` (change-stream watcher):
  - Watches the `comments` collection for inserts.
  - For each new comment it:
    - Fetches the associated task to determine participants (owner, creator, assignees).
    - Resolves user details for participants and mentioned users (via Users service or DB lookup).
    - Inserts a comment notification document into the `notifications` collection.
    - Sends emails to participants and mentioned users depending on project-level notification settings.

Routes

- `GET /health`
  - Purpose: Health check for the comments-email service.
  - Response: `200` with service status.

- `GET /send_test_email`
  - Purpose: Send a test email via Flask-Mail. Uses `TEST_EMAIL_RECIPIENT` or configured `MAIL_USERNAME`.
  - Response: `200` on success, `500` on failure.

Developer notes

- The service relies on `notification_settings` to decide whether to send comment emails for a project (`allowEmailComments`).
- The watcher requires MongoDB change stream pre/post images to be enabled for the `comments` collection.

Functions (internal)

- `send_email_notification(email, username, subject, html_content, notification_type)`
  - Purpose: Wrapper around Flask-Mail to send an HTML email in the Flask app context. Logs success/failure and returns boolean.

- `insert_comment_notification(task_id, change_type, comment_id, commenter_id, mentioned_users_arr, users_involved_arr, created_at_iso, comment_text)`
  - Purpose: Insert a notification document representing the comment into the `notifications` collection and return the inserted id.

- `is_email_allowed(project_id)`
  - Purpose: Check `notification_settings` for the project and return whether comment emails are allowed (defaults to allow when settings missing).

- `watch_comments()`
  - Purpose: MongoDB change-stream watcher that reacts to new comment inserts, resolves participants and mentioned users, writes notifications, and triggers emails as permitted by settings.

- `send_test_email()`
  - Purpose: HTTP route to send a simple test email to configured test recipient and verify the mail pipeline.

