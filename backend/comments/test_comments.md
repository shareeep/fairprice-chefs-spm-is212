# Comments Service - Unit Test Documentation

## Overview
This test suite validates the comments service, which handles the creation, retrieval, and deletion of comments on tasks. It manages MongoDB operations for comment storage and provides REST API endpoints for comment management.

## Helper Classes

### FakeInsertOneResult
**Purpose:** Simulates MongoDB's InsertOneResult object.

**Attributes:**
- `inserted_id` - stores the ID of the inserted comment document

**Usage:** Returned by `FakeCollection.insert_one()` to mimic MongoDB behavior

### FakeDeleteResult
**Purpose:** Simulates MongoDB's DeleteResult object for deletion operations.

**Attributes:**
- `deleted_count` - number of documents deleted (0 or 1)

**Usage:** Returned by `FakeCollection.delete_one()` to provide deletion feedback

### FakeCursor
**Purpose:** Simulates MongoDB cursor for iterating through query results with support for sorting, pagination.

**Methods:**
- `sort(key, direction)` - sorts results by key in specified direction (-1 for descending, 1 for ascending)
- `skip(count)` - skips first `count` results for pagination
- `limit(count)` - limits results to `count` documents
- `__iter__()` - enables iteration over paginated results

**Usage:** Returned by `FakeCollection.find()` to support query result traversal

### FakeCollection
**Purpose:** In-memory mock of MongoDB collection for testing without actual database.

**Methods:**
- `insert_one(doc)` - adds document to in-memory storage using comment_id as key, returns FakeInsertOneResult
- `count_documents(query)` - returns count of all documents or documents matching task_id
- `find(query, projection)` - returns FakeCursor with documents matching task_id filter
- `find_one(query, projection)` - retrieves single document by comment_id, task_id, or project_id
- `delete_one(query)` - removes document by comment_id, returns FakeDeleteResult

**Storage:** Uses dictionary (docs) with comment IDs as keys for O(1) lookups

## Helper Functions

### load_app_with_fake(fake_collection, forced_id="CMT-001")
**Purpose:** Sets up isolated test environment with mocked dependencies.

**Process:**
1. Clears any previously loaded modules (comments, connection)
2. Stubs the connection module BEFORE imports to prevent real DB connections
3. Injects fake MongoDB collection via `get_mongodb_connection()`
4. Imports and initializes Flask app with mocked dependencies
5. Optionally forces predictable comment ID generation for assertions

**Returns:** Tuple of (comments module, Flask test client)

**Key Feature:** Module-level stubs prevent accidental real database connections

## Test Classes

### TestCommentsAPI

Main test class containing all comments service test cases.

## Test Cases

### Health Check Tests

#### test_health_check
**Purpose:** Validates the service health endpoint.

**Setup:** Creates empty comment collection

**Test Flow:**
1. Makes GET request to `/health`
2. Asserts status code is 200
3. Asserts response contains `{'status': 'healthy'}`

**Expected Outcome:** Service health is verifiable without database connection

**Coverage:** Endpoint availability and basic response structure

---

### Comment Retrieval Tests

#### test_get_comments_success
**Purpose:** Verifies successful retrieval of comments for a task.

**Setup:** 
1. Inserts a sample comment into fake collection with task_id='TSK-001'
2. Comment includes: ID, user info, text, mentions, attachments, timestamp

**Test Flow:**
1. Makes GET request to `/tasks/TSK-001/comments`
2. Asserts status code is 200
3. Asserts response contains 'comments' key

**Expected Outcome:** Single comment is retrieved with correct structure

**Coverage:** Basic comment query, response format

**Maps to SCRUM Story:** SCRUM-93 (View Applicable Comments on Tasks)

#### test_get_comments_empty
**Purpose:** Tests retrieval when task has no comments.

**Setup:** Creates empty collection, does not insert any comments

**Test Flow:**
1. Makes GET request to `/tasks/TSK-001/comments`
2. Asserts status code is 200
3. Asserts comments array is empty (`len(data['comments']) == 0`)

**Expected Outcome:** Empty comments list returned gracefully

**Coverage:** Edge case - no data scenario

**Maps to SCRUM Story:** SCRUM-93 (View Applicable Comments on Tasks)

#### test_get_comments_pagination
**Purpose:** Tests pagination functionality for large comment sets.

**Setup:** 
1. Inserts 15 comments all with task_id='TSK-001'
2. Each comment numbered incrementally (CMT-000 through CMT-014)

**Test Flow:**
1. Makes GET request to `/tasks/TSK-001/comments?skip=0&limit=10`
2. Asserts status code is 200
3. Implicitly verifies only 10 comments returned (via FakeCursor.limit())

**Expected Outcome:** Pagination parameters correctly limit result set

**Coverage:** Query parameter handling, cursor pagination logic

**Maps to SCRUM Story:** SCRUM-93 (View Applicable Comments on Tasks)

---

### Comment Creation Tests

#### test_post_comment_success
**Purpose:** Verifies successful comment creation with all required fields.

**Setup:** Prepares payload with user_id, username, text, mentions, attachments

**Test Flow:**
1. Makes POST request to `/tasks/TSK-001/comments` with payload
2. Asserts status code is 201 (Created)
3. Asserts response contains 'comment_id' field

**Expected Outcome:** Comment is inserted and assigned unique ID

**Coverage:** Comment creation, ID generation, response structure

**Maps to SCRUM Story:** SCRUM-74 (Add Comments to Tasks)

#### test_post_comment_missing_user_id
**Purpose:** Tests validation of required user_id field.

**Setup:** Prepares payload WITHOUT user_id field

**Test Flow:**
1. Makes POST request to `/tasks/TSK-001/comments` with incomplete payload
2. Asserts status code is 400 (Bad Request)

**Expected Outcome:** Request rejected with validation error

**Coverage:** Input validation - missing required field

**Maps to SCRUM Story:** SCRUM-74 (Add Comments to Tasks)

#### test_post_comment_missing_username
**Purpose:** Tests validation of required username field.

**Setup:** Prepares payload WITHOUT username field

**Test Flow:**
1. Makes POST request to `/tasks/TSK-001/comments` with incomplete payload
2. Asserts status code is 400 (Bad Request)

**Expected Outcome:** Request rejected with validation error

**Coverage:** Input validation - missing required field

**Maps to SCRUM Story:** SCRUM-74 (Add Comments to Tasks)

#### test_post_comment_missing_text
**Purpose:** Tests validation of required text/content field.

**Setup:** Prepares payload WITHOUT text field

**Test Flow:**
1. Makes POST request to `/tasks/TSK-001/comments` with incomplete payload
2. Asserts status code is 400 (Bad Request)

**Expected Outcome:** Request rejected with validation error

**Coverage:** Input validation - missing required field

**Maps to SCRUM Story:** SCRUM-74 (Add Comments to Tasks)

#### test_post_comment_with_mentions
**Purpose:** Tests comment creation with user mentions.

**Setup:** Prepares payload with mentioned_users=['user-2'] and text containing @mention

**Test Flow:**
1. Makes POST request to `/tasks/TSK-001/comments` with mentions
2. Asserts status code is 201 (Created)
3. Asserts mention data is preserved

**Expected Outcome:** Comments with mentions are successfully created

**Coverage:** Mention/tagging functionality

**Maps to SCRUM Story:** SCRUM-74 (Add Comments to Tasks) + SCRUM-132 (Mentions)

#### test_post_comment_with_attachments
**Purpose:** Tests comment creation with file attachments.

**Setup:** Prepares payload with attachment_urls=['http://example.com/file.txt']

**Test Flow:**
1. Makes POST request to `/tasks/TSK-001/comments` with attachments
2. Asserts status code is 201 (Created)
3. Asserts attachment data is preserved

**Expected Outcome:** Comments with attachments are successfully created

**Coverage:** File attachment handling

**Maps to SCRUM Story:** SCRUM-74 (Add Comments to Tasks)

---

### Comment Deletion Tests

#### test_delete_comment_success
**Purpose:** Verifies successful comment deletion.

**Setup:** 
1. Inserts a comment with comment_id='CMT-001'
2. Verifies comment exists in fake collection

**Test Flow:**
1. Makes DELETE request to `/comments/CMT-001`
2. Asserts status code is 200 (OK)
3. Asserts comment is removed from storage (`'CMT-001' not in self.fake.docs`)

**Expected Outcome:** Comment is permanently removed from database

**Coverage:** Deletion operation, cleanup verification

**Maps to SCRUM Story:** SCRUM-94 (Delete Applicable Comments on Tasks)

#### test_delete_comment_not_found
**Purpose:** Tests deletion of non-existent comment.

**Setup:** Does not insert any comment with ID 'CMT-999'

**Test Flow:**
1. Makes DELETE request to `/comments/CMT-999`
2. Asserts status code is 404 (Not Found)

**Expected Outcome:** Graceful error response for missing comment

**Coverage:** Error handling - resource not found

**Maps to SCRUM Story:** SCRUM-94 (Delete Applicable Comments on Tasks)

---

### ID Generation Tests

#### test_comment_id_generation
**Purpose:** Validates comment ID generation format and uniqueness.

**Setup:** Imports ID generator function from comments module

**Test Flow:**
1. Calls `generate_comment_id()`
2. Asserts returned ID starts with 'CMT-' prefix
3. Implicitly tests uniqueness through incrementing IDs

**Expected Outcome:** Generated IDs follow expected format

**Coverage:** ID generation logic, format consistency

**Maps to SCRUM Story:** SCRUM-74 (Add Comments to Tasks)

---

## Test Data Structure

### Sample Comment Document
```python
{
    'comment_id': 'CMT-001',
    'task_id': 'TSK-001',
    'user_id': 'user-1',
    'username': 'TestUser',
    'text': 'Test comment',
    'mentioned_users': ['user-2'],
    'attachment_urls': ['http://example.com/file.txt'],
    'created_at': '2025-10-13T10:00:00Z'
}
```

---

## Test Execution Flow

### Setup (setUp method)
1. Creates fresh FakeCollection instance
2. Calls load_app_with_fake() to initialize service
3. Initializes test client for making HTTP requests

### Teardown (tearDown method)
1. Clears all documents from fake collection
2. Ensures clean state for next test

---

## Coverage Summary

| Feature | Test Count | Status |
|---------|-----------|--------|
| Comment Retrieval | 3 | ✅ Complete |
| Comment Creation | 6 | ✅ Complete |
| Comment Deletion | 2 | ✅ Complete |
| ID Generation | 1 | ✅ Complete |
| Health Check | 1 | ✅ Complete |
| **Total** | **13** | **✅ Complete** |

---

## SCRUM Story Coverage

| SCRUM ID | Story | Tests |
|----------|-------|-------|
| SCRUM-74 | Add Comments to Tasks | test_post_comment_success, test_post_comment_with_mentions, test_post_comment_with_attachments, test_post_comment_missing_* |
| SCRUM-93 | View Applicable Comments on Tasks | test_get_comments_success, test_get_comments_empty, test_get_comments_pagination |
| SCRUM-94 | Delete Applicable Comments on Tasks | test_delete_comment_success, test_delete_comment_not_found |

---

## Edge Cases & Error Handling

### Validated Edge Cases
1. **Empty comment collections** - Returns gracefully with empty list
2. **Pagination on large datasets** - Correctly limits and skips results
3. **Missing required fields** - Properly validates and rejects
4. **Non-existent resources** - Returns 404 errors appropriately
5. **Comment mentions and attachments** - Preserves complex data structures

### Error Scenarios
1. **Missing user_id** - 400 Bad Request
2. **Missing username** - 400 Bad Request
3. **Missing text** - 400 Bad Request
4. **Delete non-existent comment** - 404 Not Found

---

## Dependencies & Mocks

### Mocked Components
- **MongoDB Connection** - Replaced with FakeCollection
- **comment_id Generator** - Can be forced to specific values for deterministic testing
- **Flask Application** - Initialized with test client

### External Services
None directly tested; this is an isolated unit test suite

---

## Key Testing Principles Applied

1. **Isolation** - Each test is independent with fresh setup/teardown
2. **Determinism** - No external dependencies, consistent results
3. **Clarity** - Test names describe exact behavior being validated
4. **Coverage** - Both happy paths and error scenarios included
5. **Maintainability** - Fake objects centralize mock logic

---

## Running the Tests

```bash
# Run all comment service tests
python -m unittest backend/comments/test_comments.py

# Run specific test
python -m unittest backend/comments/test_comments.py.TestCommentsAPI.test_post_comment_success

# Run with verbose output
python -m unittest backend/comments/test_comments.py -v
```