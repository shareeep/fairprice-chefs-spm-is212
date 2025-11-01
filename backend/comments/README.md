# Comments Service - Unit Tests Guide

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
