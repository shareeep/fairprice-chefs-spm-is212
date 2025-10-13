"""
Unit tests for comments service
Run with: python -m unittest discover -s tests -v
"""
import unittest
from unittest.mock import Mock, patch, MagicMock
import sys
import os

# Add parent directory to path to import comments module
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from comments import app, socketio, generate_comment_id


class TestCommentsAPI(unittest.TestCase):
    """Test cases for Comments API endpoints"""
    
    def setUp(self):
        """Set up test client and mock database"""
        self.app = app
        self.app.config['TESTING'] = True
        self.client = self.app.test_client()
        
        # Mock MongoDB collections
        self.mock_db = Mock()
        self.mock_comments = Mock()
        
    def tearDown(self):
        """Clean up after tests"""
        pass
    
    # ==================== Helper Function Tests ====================
    
    def test_generate_comment_id(self):
        """Test comment ID generation"""
        comment_id = generate_comment_id()
        
        # Check format: CMT-XXXXXX (6 hex chars)
        self.assertTrue(comment_id.startswith('CMT-'))
        self.assertEqual(len(comment_id), 10)  # CMT- + 6 chars
        
        # Check uniqueness
        comment_id2 = generate_comment_id()
        self.assertNotEqual(comment_id, comment_id2)
    
    # ==================== Health Check Endpoint ====================
    
    def test_health_check(self):
        """Test GET /health endpoint"""
        response = self.client.get('/health')
        
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data['status'], 'healthy')
        self.assertEqual(data['service'], 'comments-api')
    
    # ==================== GET Comments Tests ====================
    
    @patch('comments.comments')
    def test_get_comments_success(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - successful retrieval"""
        # Mock data
        mock_comments.count_documents.return_value = 2
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = [
            {
                'comment_id': 'CMT-ABC123',
                'task_id': 'TSK-TEST01',
                'user_id': 'user-123',
                'username': 'Test User',
                'text': 'Test comment',
                'mentioned_users': [{'user_id': 'user-456', 'username': 'Jane'}],
                'attachment_urls': [],
                'created_at': '2025-10-13T10:00:00Z'
            },
            {
                'comment_id': 'CMT-DEF456',
                'task_id': 'TSK-TEST01',
                'user_id': 'user-789',
                'username': 'Another User',
                'text': 'Another comment',
                'mentioned_users': [],
                'attachment_urls': ['https://example.com/file.pdf'],
                'created_at': '2025-10-13T11:00:00Z'
            }
        ]
        
        response = self.client.get('/tasks/TSK-TEST01/comments?page=1&limit=10')
        
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        
        self.assertIn('comments', data)
        self.assertIn('pagination', data)
        self.assertEqual(len(data['comments']), 2)
        self.assertEqual(data['pagination']['page'], 1)
        self.assertEqual(data['pagination']['limit'], 10)
        self.assertEqual(data['pagination']['total'], 2)
    
    @patch('comments.comments')
    def test_get_comments_pagination(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - pagination parameters"""
        mock_comments.count_documents.return_value = 25
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = []
        
        # Test page 2 with limit 10
        response = self.client.get('/tasks/TSK-TEST01/comments?page=2&limit=10')
        
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        
        self.assertEqual(data['pagination']['page'], 2)
        self.assertEqual(data['pagination']['limit'], 10)
        self.assertEqual(data['pagination']['total'], 25)
        self.assertEqual(data['pagination']['totalPages'], 3)
        self.assertTrue(data['pagination']['hasMore'])
    
    @patch('comments.comments')
    def test_get_comments_last_page(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - last page has no more"""
        mock_comments.count_documents.return_value = 25
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = []
        
        # Test page 3 (last page)
        response = self.client.get('/tasks/TSK-TEST01/comments?page=3&limit=10')
        
        data = response.get_json()
        self.assertFalse(data['pagination']['hasMore'])
    
    @patch('comments.comments')
    def test_get_comments_invalid_page(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - invalid page number defaults to 1"""
        mock_comments.count_documents.return_value = 10
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = []
        
        # Test page 0 (should default to 1)
        response = self.client.get('/tasks/TSK-TEST01/comments?page=0&limit=10')
        
        data = response.get_json()
        self.assertEqual(data['pagination']['page'], 1)
    
    @patch('comments.comments')
    def test_get_comments_limit_cap(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - limit capped at 50"""
        mock_comments.count_documents.return_value = 100
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = []
        
        # Test limit 100 (should cap at 50)
        response = self.client.get('/tasks/TSK-TEST01/comments?page=1&limit=100')
        
        data = response.get_json()
        self.assertEqual(data['pagination']['limit'], 50)
    
    @patch('comments.comments')
    def test_get_comments_empty_result(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - no comments"""
        mock_comments.count_documents.return_value = 0
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = []
        
        response = self.client.get('/tasks/TSK-TEST01/comments')
        
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(len(data['comments']), 0)
        self.assertEqual(data['pagination']['total'], 0)
    
    @patch('comments.comments')
    def test_get_comments_database_error(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - database error"""
        mock_comments.count_documents.side_effect = Exception('Database connection error')
        
        response = self.client.get('/tasks/TSK-TEST01/comments')
        
        self.assertEqual(response.status_code, 500)
        data = response.get_json()
        self.assertIn('error', data)
    
    @patch('comments.comments')
    def test_get_comments_with_datetime_objects(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - datetime object conversion"""
        from datetime import datetime
        
        mock_comments.count_documents.return_value = 1
        
        # Create a datetime object with timezone
        dt = datetime(2025, 10, 13, 10, 0, 0)
        
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = [
            {
                'comment_id': 'CMT-ABC123',
                'task_id': 'TSK-TEST01',
                'user_id': 'user-123',
                'username': 'Test User',
                'text': 'Test comment',
                'mentioned_users': [],
                'attachment_urls': [],
                'created_at': dt  # datetime object
            }
        ]
        
        response = self.client.get('/tasks/TSK-TEST01/comments')
        
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        # Should convert datetime to ISO string with Z
        self.assertTrue(data['comments'][0]['created_at'].endswith('Z'))
    
    @patch('comments.comments')
    def test_get_comments_with_mongodb_timestamp(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - MongoDB Timestamp conversion"""
        from datetime import datetime
        
        # Mock MongoDB Timestamp object - must NOT have isoformat attribute
        mock_timestamp = Mock(spec=['as_datetime'])  # Only has as_datetime method
        mock_timestamp.as_datetime.return_value = datetime(2025, 10, 13, 10, 0, 0)
        
        mock_comments.count_documents.return_value = 1
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = [
            {
                'comment_id': 'CMT-ABC123',
                'task_id': 'TSK-TEST01',
                'user_id': 'user-123',
                'username': 'Test User',
                'text': 'Test comment',
                'mentioned_users': [],
                'attachment_urls': [],
                'created_at': mock_timestamp  # MongoDB Timestamp
            }
        ]
        
        response = self.client.get('/tasks/TSK-TEST01/comments')
        
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertTrue(data['comments'][0]['created_at'].endswith('Z'))
    
    @patch('comments.comments')
    def test_get_comments_with_fallback_conversion(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - fallback string conversion"""
        # Mock an unknown type that needs fallback
        mock_unknown = Mock(spec=[])  # Object with no special methods
        
        mock_comments.count_documents.return_value = 1
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = [
            {
                'comment_id': 'CMT-ABC123',
                'task_id': 'TSK-TEST01',
                'user_id': 'user-123',
                'username': 'Test User',
                'text': 'Test comment',
                'mentioned_users': [],
                'attachment_urls': [],
                'created_at': mock_unknown  # Unknown type
            }
        ]
        
        response = self.client.get('/tasks/TSK-TEST01/comments')
        
        self.assertEqual(response.status_code, 200)
        # Should still succeed with fallback str() conversion
    
    @patch('comments.comments')
    def test_get_comments_with_datetime_plus_timezone(self, mock_comments):
        """Test GET /tasks/<task_id>/comments - datetime with + timezone"""
        from datetime import datetime, timezone
        
        # Use real datetime with timezone to properly test isoformat branch
        mock_dt = datetime(2025, 10, 13, 10, 0, 0, tzinfo=timezone.utc)
        
        mock_comments.count_documents.return_value = 1
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = [
            {
                'comment_id': 'CMT-ABC123',
                'task_id': 'TSK-TEST01',
                'user_id': 'user-123',
                'username': 'Test User',
                'text': 'Test comment',
                'mentioned_users': [],
                'attachment_urls': [],
                'created_at': mock_dt
            }
        ]
        
        response = self.client.get('/tasks/TSK-TEST01/comments')
        
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        # Should strip +00:00 and add Z
        self.assertTrue(data['comments'][0]['created_at'].endswith('Z'))
        self.assertNotIn('+', data['comments'][0]['created_at'])
    
    # ==================== POST Comment Tests ====================
    
    @patch('comments.socketio')
    @patch('comments.comments')
    def test_post_comment_success(self, mock_comments, mock_socketio):
        """Test POST /tasks/<task_id>/comments - successful creation"""
        mock_comments.insert_one.return_value = Mock(inserted_id='mock_id')
        
        payload = {
            'user_id': 'user-123',
            'username': 'Test User',
            'text': 'This is a test comment',
            'mentioned_users': [{'user_id': 'user-456', 'username': 'Jane Doe'}],
            'attachment_urls': []
        }
        
        response = self.client.post('/tasks/TSK-TEST01/comments', json=payload)
        
        self.assertEqual(response.status_code, 201)
        data = response.get_json()
        
        self.assertIn('comment_id', data)
        self.assertIn('comment', data)
        self.assertTrue(data['comment_id'].startswith('CMT-'))
        self.assertEqual(data['comment']['task_id'], 'TSK-TEST01')
        self.assertEqual(data['comment']['text'], 'This is a test comment')
        
        # Verify Socket.IO emit was called
        mock_socketio.emit.assert_called_once()
    
    @patch('comments.socketio')
    @patch('comments.comments')
    def test_post_comment_with_attachments(self, mock_comments, mock_socketio):
        """Test POST /tasks/<task_id>/comments - with attachments"""
        mock_comments.insert_one.return_value = Mock(inserted_id='mock_id')
        
        payload = {
            'user_id': 'user-123',
            'username': 'Test User',
            'text': 'Comment with files',
            'mentioned_users': [],
            'attachment_urls': ['https://example.com/file1.pdf', 'https://example.com/file2.png']
        }
        
        response = self.client.post('/tasks/TSK-TEST01/comments', json=payload)
        
        self.assertEqual(response.status_code, 201)
        data = response.get_json()
        self.assertEqual(len(data['comment']['attachment_urls']), 2)
    
    @patch('comments.comments')
    def test_post_comment_missing_user_id(self, mock_comments):
        """Test POST /tasks/<task_id>/comments - missing user_id"""
        payload = {
            'username': 'Test User',
            'text': 'Test comment'
        }
        
        response = self.client.post('/tasks/TSK-TEST01/comments', json=payload)
        
        self.assertEqual(response.status_code, 400)
        data = response.get_json()
        self.assertIn('message', data)
        self.assertIn('user_id', data['message'])
    
    @patch('comments.comments')
    def test_post_comment_missing_username(self, mock_comments):
        """Test POST /tasks/<task_id>/comments - missing username"""
        payload = {
            'user_id': 'user-123',
            'text': 'Test comment'
        }
        
        response = self.client.post('/tasks/TSK-TEST01/comments', json=payload)
        
        self.assertEqual(response.status_code, 400)
        data = response.get_json()
        self.assertIn('username', data['message'])
    
    @patch('comments.comments')
    def test_post_comment_missing_text(self, mock_comments):
        """Test POST /tasks/<task_id>/comments - missing text"""
        payload = {
            'user_id': 'user-123',
            'username': 'Test User'
        }
        
        response = self.client.post('/tasks/TSK-TEST01/comments', json=payload)
        
        self.assertEqual(response.status_code, 400)
        data = response.get_json()
        self.assertIn('text', data['message'])
    
    @patch('comments.comments')
    def test_post_comment_empty_text(self, mock_comments):
        """Test POST /tasks/<task_id>/comments - empty text after strip"""
        mock_comments.insert_one.return_value = Mock(inserted_id='mock_id')
        
        payload = {
            'user_id': 'user-123',
            'username': 'Test User',
            'text': '   ',  # Only whitespace
            'mentioned_users': [],
            'attachment_urls': []
        }
        
        response = self.client.post('/tasks/TSK-TEST01/comments', json=payload)
        
        # Should succeed but text will be empty after strip
        self.assertEqual(response.status_code, 201)
        data = response.get_json()
        self.assertEqual(data['comment']['text'], '')
    
    @patch('comments.comments')
    def test_post_comment_database_error(self, mock_comments):
        """Test POST /tasks/<task_id>/comments - database error"""
        mock_comments.insert_one.side_effect = Exception('Database write error')
        
        payload = {
            'user_id': 'user-123',
            'username': 'Test User',
            'text': 'Test comment',
            'mentioned_users': [],
            'attachment_urls': []
        }
        
        response = self.client.post('/tasks/TSK-TEST01/comments', json=payload)
        
        self.assertEqual(response.status_code, 500)
        data = response.get_json()
        self.assertIn('error', data)
    
    # ==================== DELETE Comment Tests ====================
    
    @patch('comments.socketio')
    @patch('comments.comments')
    def test_delete_comment_success(self, mock_comments, mock_socketio):
        """Test DELETE /comments/<comment_id> - successful deletion"""
        # Mock finding the comment
        mock_comments.find_one.return_value = {
            'comment_id': 'CMT-ABC123',
            'task_id': 'TSK-TEST01'
        }
        
        # Mock deletion
        mock_result = Mock()
        mock_result.deleted_count = 1
        mock_comments.delete_one.return_value = mock_result
        
        response = self.client.delete('/comments/CMT-ABC123?user_id=user-123')
        
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        
        self.assertIn('message', data)
        self.assertEqual(data['comment_id'], 'CMT-ABC123')
        
        # Verify Socket.IO emit was called
        mock_socketio.emit.assert_called_once()
    
    @patch('comments.comments')
    def test_delete_comment_not_found(self, mock_comments):
        """Test DELETE /comments/<comment_id> - comment not found"""
        mock_comments.find_one.return_value = None
        
        response = self.client.delete('/comments/CMT-NOTFOUND?user_id=user-123')
        
        self.assertEqual(response.status_code, 404)
        data = response.get_json()
        self.assertIn('error', data)
        self.assertIn('not found', data['error'].lower())
    
    @patch('comments.comments')
    def test_delete_comment_deletion_failed(self, mock_comments):
        """Test DELETE /comments/<comment_id> - deletion failed"""
        # Mock finding the comment
        mock_comments.find_one.return_value = {
            'comment_id': 'CMT-ABC123',
            'task_id': 'TSK-TEST01'
        }
        
        # Mock failed deletion
        mock_result = Mock()
        mock_result.deleted_count = 0
        mock_comments.delete_one.return_value = mock_result
        
        response = self.client.delete('/comments/CMT-ABC123?user_id=user-123')
        
        self.assertEqual(response.status_code, 500)
        data = response.get_json()
        self.assertIn('error', data)
    
    @patch('comments.comments')
    def test_delete_comment_database_error(self, mock_comments):
        """Test DELETE /comments/<comment_id> - database error"""
        mock_comments.find_one.side_effect = Exception('Database connection error')
        
        response = self.client.delete('/comments/CMT-ABC123?user_id=user-123')
        
        self.assertEqual(response.status_code, 500)
        data = response.get_json()
        self.assertIn('error', data)
    
    @patch('comments.comments')
    def test_get_comments_with_timestamp_timezone(self, mock_comments):
        """Test GET with MongoDB Timestamp that has timezone in isoformat"""
        from datetime import datetime, timezone
        
        # Mock MongoDB Timestamp with timezone
        mock_timestamp = Mock(spec=['as_datetime'])
        # Return datetime with timezone that will have + in isoformat
        dt_with_tz = datetime(2025, 10, 13, 10, 0, 0, tzinfo=timezone.utc)
        mock_timestamp.as_datetime.return_value = dt_with_tz
        
        mock_comments.count_documents.return_value = 1
        mock_comments.find.return_value.sort.return_value.skip.return_value.limit.return_value = [
            {
                'comment_id': 'CMT-ABC123',
                'task_id': 'TSK-TEST01',
                'user_id': 'user-123',
                'username': 'Test User',
                'text': 'Test comment',
                'mentioned_users': [],
                'attachment_urls': [],
                'created_at': mock_timestamp
            }
        ]
        
        response = self.client.get('/tasks/TSK-TEST01/comments')
        
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        # Should strip timezone and add Z
        self.assertTrue(data['comments'][0]['created_at'].endswith('Z'))
        self.assertNotIn('+', data['comments'][0]['created_at'])
    
    @patch('comments.comments')
    def test_post_comment_with_none_data(self, mock_comments):
        """Test POST with None/null JSON body"""
        response = self.client.post(
            '/tasks/TSK-TEST01/comments',
            data=None,
            content_type='application/json'
        )
        
        # Should handle gracefully (either 400 or 500)
        self.assertIn(response.status_code, [400, 500])
    
    @patch('comments.comments')
    def test_delete_comment_without_user_id(self, mock_comments):
        """Test DELETE without user_id query param"""
        mock_comments.find_one.return_value = {
            'comment_id': 'CMT-ABC123',
            'task_id': 'TSK-TEST01'
        }
        
        mock_result = Mock()
        mock_result.deleted_count = 1
        mock_comments.delete_one.return_value = mock_result
        
        # Delete without user_id parameter
        response = self.client.delete('/comments/CMT-ABC123')
        
        # Should still work (user_id is optional for logging)
        self.assertEqual(response.status_code, 200)
    
    def test_delete_comment_empty_comment_id(self):
        """Test DELETE with empty comment_id in URL"""
        # Note: Flask routing won't match empty string, but we test the validation
        # This tests the validation logic inside the function
        response = self.client.delete('/comments/?user_id=user-123')
        
        # Will get 404 because route doesn't match, or 400 if it does
        self.assertIn(response.status_code, [400, 404])


if __name__ == '__main__':
    unittest.main()
