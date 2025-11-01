# Tasks Service (backend/tasks/tasks.py)

This document describes the HTTP routes provided by the Tasks service (`tasks.py`). The service exposes task CRUD operations and a few helper endpoints used by other services.

Routes

- `GET /health`
  - Purpose: Health check for the Tasks API.
  - Response: JSON with `{ "status": "healthy", "service": "tasks-api" }`.

- `GET /get_tasks/<ownerId>`
  - Purpose: Return tasks where the given `ownerId` is the owner, creator, or in `assigned_users`.
  - Path params: `ownerId` (string)
  - Response: `200` with a JSON array of task objects (empty array if none). `400` if missing ownerId.

- `POST /add_task`
  - Purpose: Create a new task document.
  - Body: JSON containing required fields (creatorId, ownerId, title, description, priority, assigned_users, tags, project, due_date, etc.).
  - Response: `200` with confirmation and inserted task id, or `400` for missing fields.

- `PUT /update_task_status`
  - Purpose: Update a task's `status` (e.g., move to done). Also emits socket events and triggers recurring task logic when appropriate.
  - Body: JSON with `taskId` and `status`.
  - Response: `200` on success, `400` for missing fields, `404` if task not found.

- `PATCH /update_task_details`
  - Purpose: Update allowed task fields (assigned_users, tags, description, priority, title, project, due_date, ownerId).
  - Body: JSON with `taskId` and any allowed fields to set.
  - Response: `200` on success, `400` for no valid fields, `404` if task not found.

- `DELETE /delete_task/<taskId>`
  - Purpose: Delete a task by `taskId` and its subtasks.
  - Path params: `taskId` (string)
  - Response: `200` on success with deleted subtasks count, `404` if not found.

- `GET /get_task_users/<taskId>/<currentUserId>`
  - Purpose: Return the list of user IDs involved in a task (owner, creator, assignees) plus the `currentUserId`.
  - Path params: `taskId`, `currentUserId`.
  - Response: `200` with `{ "task_users": [...] }` or `404` if task not found.

- `GET /get_due_date/<taskId>`
  - Purpose: Return the `due_date` for the task.
  - Path params: `taskId`.
  - Response: `200` with `{ "due_date": "dd-mm-yyyy" }` or `404` if not found.

- `POST /get_tasks_for_users`
  - Purpose: Bulk endpoint that accepts a JSON body with `{"userIds": [<id1>, <id2>, ...]}` and returns tasks grouped by user.
  - Body: JSON with `userIds` (array of strings).
  - Response: `200` with `{ "tasksByUser": { "<userId>": [<task>, ...] }, "totalTasks": <n> }`.

Functions (internal)

- `generate_task_id()`
  - Purpose: Helper to generate a unique human-friendly task id (prefix `TSK-` + random hex).

- `health_check()`
  - Purpose: Health endpoint implementation that returns a basic service status.

- `get_tasks(ownerId)`
  - Purpose: Query MongoDB `tasks` collection for tasks where `ownerId` is owner or creator or an assignee.
  - Behavior: Builds a `$or` query and returns matching tasks (without `_id`).

- `add_task()`
  - Purpose: Create a new task document. Validates required fields, sets defaults (status, created time, generated taskId), inserts into MongoDB, emits Socket.IO event.

- `update_task_status()`
  - Purpose: Atomically update a task's `status`. Uses `taskId` or Mongo `_id` depending on the payload. Emits socket events and triggers recurring task creation when applicable.

- `update_task_details()`
  - Purpose: Patch allowed task fields. Validates and applies the update, then emits an update event.

- `delete_task(taskId)`
  - Purpose: Delete task and any subtasks related to it, emit deletion event.

- `get_task_users(taskId, currentUserId)`
  - Purpose: Return a deduplicated list of user IDs involved in a task (owner, creator, assigned users) plus the provided `currentUserId`.

- `get_due_date(taskId)`
  - Purpose: Return the `due_date` field for a task.

Notes

Notes

- The service initializes a MongoDB connection at startup. If the connection fails the process exits.
- Several endpoints emit Socket.IO events for real-time updates (task_created, task_moved, etc.).
