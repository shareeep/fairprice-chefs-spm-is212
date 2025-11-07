# Subtasks Service (backend/subtasks/subtasks.py) *

This document describes the HTTP routes and internal functions provided by the Subtasks service (`subtasks.py`). The service exposes CRUD operations for subtasks and a health check used by Docker and orchestration.

Routes

- `GET /health`
  - Purpose: Health check for the Subtasks API.
  - Response: `200` with `{ "status": "healthy", "service": "subtasks-api" }`.

- `GET /get_subtasks/<taskId>`
  - Purpose: Return subtasks where `parentTaskId` equals the provided `taskId`.
  - Path params: `taskId` (string)
  - Behavior: Validates `taskId`, builds a query for `parentTaskId`, and returns an array of subtasks (empty array if none).
  - Response: `200` with an array of subtask objects, `400` if `taskId` is missing.

- `POST /add_subtask`
  - Purpose: Create a new subtask document.
  - Body: JSON with required fields: `parentTaskId`, `creatorId`, `ownerId`, `title`, `description`, `priority`, `assigned_users`, `due_date`.
  - Behavior: Validates required fields, sets `status` to `to_do`, sets `datetime_created`, generates a `subtaskId`, inserts into MongoDB and returns the inserted id.
  - Response: `200` on success with `inserted_id`, `400` for missing required fields.

- `PUT /update_subtask_status`
  - Purpose: Update the `status` field of a subtask.
  - Body: JSON with `subtaskId` (or Mongo `_id`) and `status`.
  - Behavior: Attempts to interpret `subtaskId` as an `ObjectId` first; falls back to matching `subtaskId` field string. Returns `404` if not found.

- `PATCH /update_subtask_details`
  - Purpose: Patch allowed subtask fields: `assigned_users`, `tags`, `description`, `priority`, `title`, `due_date`.
  - Body: JSON with `subtaskId` and at least one allowed field.
  - Behavior: Validates payload, builds an update mapping, applies the update, and returns `404` if subtask not found.

- `DELETE /delete_subtask/<subtaskId>`
  - Purpose: Delete a subtask by `subtaskId` (string).
  - Path params: `subtaskId` (string)
  - Response: `200` on success, `404` if nothing was deleted.

Functions (internal)

- `generate_subtask_id()`
  - Purpose: Generate a readable unique id for subtasks. Returns a string like `SUB-<HEX>`.
  - Notes: Used when creating subtasks to provide a deterministic `subtaskId` that is safe to share in the API.

- `health_check()`
  - Purpose: Implements `GET /health` route and returns a JSON status.

- `get_subtasks(taskId)`
  - Purpose: Validate `taskId` and return all subtasks that reference it via `parentTaskId`.
  - Notes: Returns an empty array if no subtasks are found to simplify client code.

- `add_subtask()`
  - Purpose: Validate required fields, generate `subtaskId` and `datetime_created`, insert the document into the `subtasks` collection.

- `update_subtask_status()`
  - Purpose: Update a subtask's `status`. Tries to interpret the provided id as a Mongo `ObjectId` first; otherwise updates by the `subtaskId` string field.

- `update_subtask_details()`
  - Purpose: Patch allowed fields on a subtask document. Validates input and applies a `$set` update.

- `delete_subtask(subtaskId)`
  - Purpose: Remove a subtask document using the provided `subtaskId` field value.

Developer notes

- The service obtains a MongoDB connection at startup via `connection.get_mongodb_connection()` which will exit the process if the DB is not reachable.
- When updating by id the code first attempts to use `ObjectId` so the endpoint supports both raw Mongo `_id` and the service's `subtaskId` string identifier.
- For `GET /get_subtasks/<taskId>` and other list endpoints this service returns `[]` when no results are found to avoid `404` for empty lists.
