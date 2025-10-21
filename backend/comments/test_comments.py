import unittest
import types
import importlib
from unittest.mock import MagicMock

class FakeInsertOneResult:
    def __init__(self, inserted_id=None):
        self.inserted_id = inserted_id

class FakeDeleteResult:
    def __init__(self, deleted_count=0):
        self.deleted_count = deleted_count

class FakeCursor:
    def __init__(self, results):
        self._results = results
        self._skip_count = 0
        self._limit_count = None

    def sort(self, key, direction):
        reverse = direction == -1
        self._results.sort(key=lambda x: x.get(key, ''), reverse=reverse)
        return self

    def skip(self, count):
        self._skip_count = count
        return self

    def limit(self, count):
        self._limit_count = count
        return self

    def __iter__(self):
        start = self._skip_count
        end = None
        if self._limit_count:
            end = start + self._limit_count
        return iter(self._results[start:end])

class FakeCollection:
    def __init__(self):
        self.docs = {}

    def insert_one(self, doc):
        comment_id = doc.get("comment_id")
        self.docs[comment_id] = dict(doc)
        return FakeInsertOneResult(comment_id)

    def count_documents(self, query): 
        if not query or query == {}:
            return len(self.docs)
        task_id = query.get("task_id")
        if task_id:
            return sum(1 for doc in self.docs.values() if doc.get("task_id") == task_id)
        return len(self.docs)

    def find(self, query=None, projection=None):
        query = query or {}
        results = []
        task_id = query.get("task_id")
        if task_id:
            for doc in self.docs.values():
                if doc.get("task_id") == task_id:
                    results.append(dict(doc))
        return FakeCursor(results)

    def find_one(self, query, projection=None):
        comment_id = query.get("comment_id")
        if comment_id and comment_id in self.docs:
            return dict(self.docs[comment_id])
        return None

    def delete_one(self, query):
        comment_id = query.get("comment_id")
        if comment_id and comment_id in self.docs:
            del self.docs[comment_id]
            return FakeDeleteResult(1)
        return FakeDeleteResult(0)

def load_app_with_fake(fake_collection, forced_id="CMT-001"):
    import sys
    
    # Clear any existing modules
    if "comments" in sys.modules:
        del sys.modules["comments"]
    if "connection" in sys.modules:
        del sys.modules["connection"]
    
    # Stub the connection module BEFORE any imports
    sys.modules["connection"] = types.ModuleType("connection")
    sys.modules["connection"].get_mongodb_connection = lambda: (None, None, fake_collection)
    
    # Import the app directly - this ensures module-level code runs
    from comments import app, generate_comment_id
    
    # Mock the ID generator
    generate_comment_id = MagicMock(return_value=forced_id)
    
    return None, app.test_client()

class TestCommentsAPI(unittest.TestCase):
    def setUp(self):
        self.fake = FakeCollection()
        self.comments, self.client = load_app_with_fake(self.fake, forced_id="CMT-001")

    def tearDown(self):
        self.fake.docs.clear()

    def test_health_check(self):
        response = self.client.get('/health')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()['status'], 'healthy')

    def test_get_comments_success(self):
        self.fake.insert_one({
            'comment_id': 'CMT-001',
            'task_id': 'TSK-001',
            'user_id': 'user-1',
            'username': 'TestUser',
            'text': 'Test comment',
            'mentioned_users': [],
            'attachment_urls': [],
            'created_at': '2025-10-13T10:00:00Z'
        })
        response = self.client.get('/tasks/TSK-001/comments')
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('comments', data)

    def test_get_comments_empty(self):
        response = self.client.get('/tasks/TSK-001/comments')
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(len(data['comments']), 0)

    def test_get_comments_pagination(self):
        for i in range(15):
            self.fake.insert_one({
                'comment_id': f'CMT-{i:03d}',
                'task_id': 'TSK-001',
                'user_id': 'user-1',
                'username': 'TestUser',
                'text': f'Comment {i}',
                'mentioned_users': [],
                'attachment_urls': [],
                'created_at': '2025-10-13T10:00:00Z'
            })
        response = self.client.get('/tasks/TSK-001/comments?skip=0&limit=10')
        self.assertEqual(response.status_code, 200)

    def test_post_comment_success(self):
        payload = {
            'user_id': 'user-1',
            'username': 'TestUser',
            'text': 'New comment',
            'mentioned_users': [],
            'attachment_urls': []
        }
        response = self.client.post('/tasks/TSK-001/comments', json=payload)
        self.assertEqual(response.status_code, 201)
        data = response.get_json()
        self.assertIn('comment_id', data)

    def test_post_comment_missing_user_id(self):
        payload = {
            'username': 'TestUser',
            'text': 'New comment',
            'mentioned_users': [],
            'attachment_urls': []
        }
        response = self.client.post('/tasks/TSK-001/comments', json=payload)
        self.assertEqual(response.status_code, 400)

    def test_post_comment_missing_username(self):
        payload = {
            'user_id': 'user-1',
            'text': 'New comment',
            'mentioned_users': [],
            'attachment_urls': []
        }
        response = self.client.post('/tasks/TSK-001/comments', json=payload)
        self.assertEqual(response.status_code, 400)

    def test_post_comment_missing_text(self):
        payload = {
            'user_id': 'user-1',
            'username': 'TestUser',
            'mentioned_users': [],
            'attachment_urls': []
        }
        response = self.client.post('/tasks/TSK-001/comments', json=payload)
        self.assertEqual(response.status_code, 400)

    def test_post_comment_with_mentions(self):
        payload = {
            'user_id': 'user-1',
            'username': 'TestUser',
            'text': 'Mentioning @user-2',
            'mentioned_users': ['user-2'],
            'attachment_urls': []
        }
        response = self.client.post('/tasks/TSK-001/comments', json=payload)
        self.assertEqual(response.status_code, 201)

    def test_post_comment_with_attachments(self):
        payload = {
            'user_id': 'user-1',
            'username': 'TestUser',
            'text': 'With attachments',
            'mentioned_users': [],
            'attachment_urls': ['http://example.com/file.txt']
        }
        response = self.client.post('/tasks/TSK-001/comments', json=payload)
        self.assertEqual(response.status_code, 201)

    def test_delete_comment_success(self):
        self.fake.insert_one({
            'comment_id': 'CMT-001',
            'task_id': 'TSK-001',
            'user_id': 'user-1',
            'username': 'TestUser',
            'text': 'Comment to delete',
            'mentioned_users': [],
            'attachment_urls': [],
            'created_at': '2025-10-13T10:00:00Z'
        })
        response = self.client.delete('/comments/CMT-001')
        self.assertEqual(response.status_code, 200)
        self.assertNotIn('CMT-001', self.fake.docs)

    def test_delete_comment_not_found(self):
        response = self.client.delete('/comments/CMT-999')
        self.assertEqual(response.status_code, 404)

    def test_comment_id_generation(self):
        from comments import generate_comment_id
        cid = generate_comment_id()
        self.assertTrue(cid.startswith('CMT-'))

if __name__ == '__main__': # pragma: no cover
    unittest.main() 
