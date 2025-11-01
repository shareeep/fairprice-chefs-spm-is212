# Daily Digest Service (backend/notification/daily_digest/daily_digest_service.py)

Purpose

This service compiles and sends a daily task digest email to users. It runs a scheduled job (APS cheduler) and also exposes endpoints to trigger or inspect digest behaviour.

Key functions

- `send_daily_digest_job()` (scheduled):
  - Runs once per day (configured via `CronTrigger`) and performs:
    - Fetch all users from the Users service (`/get_users`).
    - Batch-fetch tasks for eligible users using the aggregated Tasks API (`POST /get_tasks_for_users`).
    - Categorize tasks (overdue, due today, due tomorrow, due this week).
    - Send an email digest per user via Flask-Mail.
  - Config: `USERS_SERVICE_URL`, `TASKS_SERVICE_URL`, `DAILY_DIGEST_HTTP_TIMEOUT`.

Routes

- `GET /health`
  - Purpose: Health check.
  - Response: `200` JSON with service status.

- `GET /scheduler-status`
  - Purpose: Returns scheduler status and next run time for the daily digest job.
  - Response: `200` with `job_name`, `next_run_time`, `timezone`, `current_time` if job exists.

- `GET /test-digest`
  - Purpose: Trigger a one-off digest for a specific test user id (hard-coded in the code by default).
  - Behavior: Uses the same batched task fetch helper to get tasks for the test user and sends a test email.

- `GET /send-digest`
  - Purpose: Trigger a digest run for all users immediately (same flow as the scheduled run).

Developer notes

- The service uses a helper `fetch_tasks_for_users(user_ids)` which posts to the Tasks API endpoint `/get_tasks_for_users` and expects a JSON payload with `tasksByUser` mapping userId -> list of tasks. Using this aggregated endpoint prevents the N+1 pattern (one HTTP call per user) and reduces DB load.
- Timeouts for HTTP calls are configurable via the `DAILY_DIGEST_HTTP_TIMEOUT` environment variable.
- The scheduler runs in-process via APScheduler; ensure `use_reloader=False` in production or run behind a process manager.

Functions (internal)

- `fetch_tasks_for_users(user_ids)`
  - Purpose: Calls `POST {TASKS_SERVICE_URL}/get_tasks_for_users` with a JSON body of `{"userIds": [...]}`. Returns a mapping of `userId -> [tasks]` and handles timeouts and error logging.

- `send_daily_digest_job()`
  - Purpose: The main scheduled job. Fetches users from the Users service, builds the list of eligible users, calls `fetch_tasks_for_users` once per run, categorizes tasks and sends digest emails using `send_digest_email`.

- `parse_due_date(due_date_str)`
  - Purpose: Parse a `dd-mm-YYYY` string into a `date` object, returning `None` on parse error.

- `categorize_tasks(tasks)`
  - Purpose: Given a list of task dicts, split them into `overdue`, `due_today`, `due_tomorrow`, and `due_this_week` lists based on `due_date`.

- `generate_task_html(tasks, category_name)`
  - Purpose: Helper to render a small HTML fragment for a category of tasks used in the email body.

- `send_digest_email(email, username, overdue, due_today, due_tomorrow, due_this_week)`
  - Purpose: Composes the digest HTML and sends it via Flask-Mail in an application context; returns `True` on success.

