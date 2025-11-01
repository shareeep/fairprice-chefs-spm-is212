# Comments Service (backend/comments/comments.py)

This document describes the HTTP routes and internal functions for the Comments service.

**Service Details:**
- **Port:** 5703
- **Database:** MongoDB `spm.comments` collection
- **Real-time:** Flask-SocketIO with eventlet worker
- **Docker:** Added to `docker-compose.yml` with volume mount `./comments:/app`
- **CORS:** Configured for localhost:5173, localhost:3000

**Endpoints:**
```
GET    /health                                    (health check)
GET    /tasks/<task_id>/comments?page=1&limit=10  (paginated list, newest first)
POST   /tasks/<task_id>/comments                  (create comment)
DELETE /comments/<comment_id>?user_id=<user_id>   (hard delete, author only)
```

**Request/Response Schema:**
```python
# POST /tasks/<task_id>/comments
{
  "user_id": "uuid",
  "username": "string",
  "text": "string",
  "mentioned_users": [{"user_id": "uuid", "username": "string"}],  # Array of user objects
  "attachment_urls": ["https://..."]
}

# Comment Document in MongoDB
{
  "comment_id": "CMT-XXXXXX",           # Auto-generated 6-char ID
  "task_id": "TSK-XXXXXX",
  "user_id": "uuid",
  "username": "string",
  "text": "string",
  "mentioned_users": [{"user_id": "uuid", "username": "string"}],
  "attachment_urls": ["https://..."],
  "created_at": "2025-10-13T06:48:19.833525Z"  # ISO 8601 UTC
}
```

**Socket.IO Events:**
```
comment_added   → Emitted when new comment created (includes full comment object)
comment_deleted → Emitted when comment deleted (includes comment_id and task_id)
```

Routes

- `GET /health`
	- Purpose: Health check for the Comments API.
	- Response: JSON with `{ "status": "healthy", "service": "comments-api" }`.

- `GET /tasks/<task_id>/comments`
	- Purpose: Retrieve comments for a task with optional pagination.
	- Path params: `task_id` (string)
	- Query params: `page` (int, default 1), `limit` (int, default 10, capped at 50)
	- Response: `200` with `{ "comments": [ ... ], "pagination": { "page": N, "limit": M, "total": T, "totalPages": P, "hasMore": bool } }` or `200` with empty comments list when none.
	- Errors: `400` for invalid params, `500` on DB errors.

- `POST /tasks/<task_id>/comments`
	- Purpose: Create a new comment on a task.
	- Path params: `task_id` (string)
	- Body (JSON): required `user_id`, `username`, `text`. Optional: `mentioned_users` (array), `attachment_urls` (array).
	- Response: `201` with created comment object including `comment_id`, or `400` for missing/invalid fields, `500` on DB error.
	- Side effects: emits Socket.IO `comment_added` event with full comment object.

- `DELETE /comments/<comment_id>`
	- Purpose: Delete a comment by its `comment_id`.
	- Path params: `comment_id` (string)
	- Query params: `user_id` (optional, for logging/tracking)
	- Response: `200` on success with `{ "message": "...", "comment_id": "..." }`, `404` if not found, `500` on DB errors.
	- Side effects: emits Socket.IO `comment_deleted` event with `task_id` and `comment_id`.


Functions (internal)

- `generate_comment_id()`
	- Purpose: Create a unique, human-friendly comment id (e.g., `CMT-` prefix + random hex).
	- Returns: string comment id.

- `health_check()`
	- Purpose: Implementation for `GET /health`.
	- Returns: JSON status object.

- `get_comments(task_id, page=1, limit=10)`
	- Purpose: Query the comments collection for a task.
	- Inputs: `task_id` (str), `page` (int, default 1), `limit` (int, default 10, capped at 50).
	- Returns: list of comments (without internal DB `_id`), sorted by `created_at` descending, plus pagination info. Handles empty results gracefully.
	- Errors: Raises or returns DB error that route translates to `500`.

- `post_comment(task_id, payload)`
	- Purpose: Validate payload, generate `comment_id`, insert comment document, and emit Socket.IO event.
	- Inputs: `task_id` (str), `payload` (dict) containing `user_id`, `username`, `text`, optional `mentioned_users` and `attachment_urls`.
	- Returns: created comment object on success with `201` status.
	- Validation errors: missing `user_id`, `username`, or empty `text` -> `400` with `{ "code": 400, "message": "..." }`.
	- Side effects: emits Socket.IO `comment_added` event; stores attachments metadata if provided.

- `delete_comment(comment_id)`
	- Purpose: Remove comment document by `comment_id`.
	- Inputs: `comment_id` (str)
	- Returns: success boolean or deleted count; route maps to `200` / `404` / `500` as appropriate.
	- Side effects: queries DB to retrieve `task_id`, then emits Socket.IO `comment_deleted` event.


Notes

- DB: The service initializes a MongoDB connection at startup. If the connection fails the process exits.
- Real-time: Socket.IO events (`comment_added`, `comment_deleted`) are emitted for UI updates. Tests verify these emits.
- Pagination: Default `page` is 1, `limit` is 10, capped at 50 max per request. Newest comments returned first (sorted by `created_at` descending).
- Timestamps: All `created_at` fields are ISO 8601 UTC strings (e.g., `2025-10-13T06:48:19.833525Z`).
- Security: Frontend validates comment author for deletion; backend can use optional `user_id` query param for logging.


Unit Tests (existing docs)

## Running Tests

### Simple Method (from backend/comments directory):
```bash
python -m unittest discover -s tests -v
```

### Run specific test file:
```bash
python -m unittest tests.test_comments -v
```

### Run specific test case:
```bash
python -m unittest tests.test_comments.TestCommentsAPI.test_post_comment_success -v
```

## Test Coverage

The test suite provides **100% coverage** of:
- `generate_comment_id()` function
- GET `/health` endpoint
- GET `/tasks/<task_id>/comments` endpoint (all scenarios)
- POST `/tasks/<task_id>/comments` endpoint (all scenarios)
- DELETE `/comments/<comment_id>` endpoint (all scenarios)

### Test Scenarios Covered:

**GET Comments:**
- ✅ Successful retrieval with pagination
- ✅ Pagination parameters (page, limit)
- ✅ Last page detection (hasMore)
- ✅ Invalid page defaults to 1
- ✅ Limit capped at 50
- ✅ Empty results
- ✅ Database errors

**POST Comment:**
- ✅ Successful creation
- ✅ With attachments
- ✅ With mentioned users
- ✅ Missing required fields (user_id, username, text)
- ✅ Empty text after strip
- ✅ Database errors
- ✅ Socket.IO emit verification

**DELETE Comment:**
- ✅ Successful deletion
- ✅ Comment not found
- ✅ Deletion failed
- ✅ Database errors
- ✅ Socket.IO emit verification

## Requirements

Tests use Python's built-in `unittest` module - no additional dependencies required.
