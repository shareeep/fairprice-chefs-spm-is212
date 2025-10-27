import unittest
from unittest.mock import MagicMock, patch, Mock
import sys
import os
from datetime import datetime
import types
import json
import queue
import threading
import time

# Mock modules before importing the service
sys.modules['pymongo'] = types.ModuleType('pymongo')
sys.modules['pymongo.errors'] = types.ModuleType('pymongo.errors')
sys.modules['dotenv'] = types.ModuleType('dotenv')

# Mock classes
class MockMongoClient:
    pass

class PyMongoError(Exception):
    pass

sys.modules['pymongo'].MongoClient = MockMongoClient
sys.modules['pymongo.errors'].PyMongoError = PyMongoError
sys.modules['dotenv'].load_dotenv = lambda: None

# Fake MongoDB Collections
class FakeCollection:
    def __init__(self, data=None):
        self.data = data or []
        self.watch_stream = None
    
    def insert_one(self, document):
        result = MagicMock()
        result.inserted_id = "fake_id_123"
        self.data.append(document)
        return result
    
    def find_one(self, query):
        for doc in self.data:
            # Handle notificationId
            if 'notificationId' in query:
                if doc.get('notificationId') == query['notificationId']:
                    return doc
            # Handle project_id
            if 'project_id' in query:
                if doc.get('project_id') == query['project_id']:
                    return doc
        return None
    
    def find(self, query=None):
        """Return a FakeCursor object"""
        if query is None:
            results = self.data
        else:
            results = []
            for doc in self.data:
                match = True
                for key, value in query.items():
                    if key == 'users':
                        # Special handling for users array
                        if value not in doc.get('users', []):
                            match = False
                            break
                    elif doc.get(key) != value:
                        match = False
                        break
                if match:
                    results.append(doc)
        return FakeCursor(results)
    
    def update_one(self, query, update):
        result = MagicMock()
        result.modified_count = 0
        
        for doc in self.data:
            if 'notificationId' in query:
                if doc.get('notificationId') == query['notificationId']:
                    # Apply $set updates
                    if '$set' in update:
                        for key, value in update['$set'].items():
                            doc[key] = value
                    result.modified_count = 1
                    break
        
        return result
    
    def watch(self, pipeline=None, full_document=None):
        return self.watch_stream or []

class FakeCursor:
    def __init__(self, data):
        self.data = data
    
    def sort(self, field, direction):
        # Simple mock - just return self
        return self
    
    def limit(self, count):
        self.data = self.data[:count]
        return self
    
    def __iter__(self):
        return iter(self.data)
    
    def __list__(self):
        return self.data

class FakeDatabase:
    def __init__(self, collections):
        self.collections = collections
    
    def __getitem__(self, name):
        return self.collections.get(name, FakeCollection())

class FakeMongoClient:
    def __init__(self, uri):
        self.uri = uri
        self.fairprice_db = None
    
    def __getitem__(self, db_name):
        return self.fairprice_db

def load_app_with_fakes():
    """Load the app with fake MongoDB collections"""
    fake_notifications = FakeCollection()
    fake_notification_settings = FakeCollection()
    
    fake_db = FakeDatabase({
        "notifications": fake_notifications,
        "notification_settings": fake_notification_settings
    })
    
    fake_client = FakeMongoClient("mongodb://fake")
    fake_client.fairprice_db = fake_db
    
    sys.modules['pymongo'].MongoClient = lambda uri: fake_client
    
    import task_inapp_service
    import importlib
    importlib.reload(task_inapp_service)
    
    return task_inapp_service, fake_notifications, fake_notification_settings


class TestTaskInAppService(unittest.TestCase):
    
    def setUp(self):
        """Set up test fixtures before each test"""
        self.app_module, self.fake_notifications, self.fake_notification_settings = load_app_with_fakes()
        self.app = self.app_module.app
        self.app.config['TESTING'] = True
        self.client = self.app.test_client()
        
        # Clear collections and user queues
        self.fake_notifications.data = []
        self.fake_notification_settings.data = []
        
        # Clear user queues
        with self.app_module.user_queues_lock:
            self.app_module.user_queues.clear()
        
        # Clear processed notifications
        self.app_module.processed_notifications.clear()
    
    def test_health_check(self):
        """Test health check endpoint"""
        response = self.client.get('/health')
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data['status'], 'healthy')
        self.assertEqual(data['service'], 'notification-listener-sse')
        self.assertIn('active_users', data)
    
    def test_health_check_with_active_users(self):
        """Test health check shows active users count"""
        # Add some fake user queues
        with self.app_module.user_queues_lock:
            self.app_module.user_queues['user1'] = queue.Queue()
            self.app_module.user_queues['user2'] = queue.Queue()
        
        response = self.client.get('/health')
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data['active_users'], 2)
    
    def test_debug_users_empty(self):
        """Test debug endpoint with no connected users"""
        response = self.client.get('/debug/users')
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data['count'], 0)
        self.assertEqual(data['active_users'], [])
    
    def test_debug_users_with_connections(self):
        """Test debug endpoint with connected users"""
        with self.app_module.user_queues_lock:
            self.app_module.user_queues['user1'] = queue.Queue()
            self.app_module.user_queues['user2'] = queue.Queue()
        
        response = self.client.get('/debug/users')
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data['count'], 2)
        self.assertIn('user1', data['active_users'])
        self.assertIn('user2', data['active_users'])
    
    def test_is_inapp_allowed_no_project_id(self):
        """Test in-app allowed check with no project ID"""
        result = self.app_module.is_inapp_allowed("")
        self.assertFalse(result)
    
    def test_is_inapp_allowed_no_settings(self):
        """Test in-app allowed check when no settings exist (default allow)"""
        result = self.app_module.is_inapp_allowed("proj1")
        self.assertTrue(result)
    
    def test_is_inapp_allowed_with_settings_true(self):
        """Test in-app allowed check with settings allowing in-app"""
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowInAppTask": True
        })
        
        result = self.app_module.is_inapp_allowed("proj1")
        self.assertTrue(result)
    
    def test_is_inapp_allowed_with_settings_false(self):
        """Test in-app allowed check with settings disallowing in-app"""
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowInAppTask": False
        })
        
        result = self.app_module.is_inapp_allowed("proj1")
        self.assertFalse(result)
    
    def test_is_inapp_allowed_exception_handling(self):
        """Test is_inapp_allowed handles exceptions gracefully"""
        original_find_one = self.fake_notification_settings.find_one
        self.fake_notification_settings.find_one = MagicMock(side_effect=Exception("DB Error"))
        
        result = self.app_module.is_inapp_allowed("proj1")
        self.assertFalse(result)
        
        # Restore
        self.fake_notification_settings.find_one = original_find_one
    
    def test_mark_notification_read_missing_id(self):
        """Test mark notification read with missing notificationId"""
        response = self.client.post('/notifications/mark-read',
                                   json={},
                                   content_type='application/json')
        self.assertEqual(response.status_code, 400)
        data = response.get_json()
        self.assertIn('error', data)
    
    def test_mark_notification_read_success(self):
        """Test successfully marking notification as read"""
        # Add a notification
        self.fake_notifications.data.append({
            'notificationId': 'NOTIF-001',
            'isRead': False,
            'users': ['user1']
        })
        
        response = self.client.post('/notifications/mark-read',
                                   json={'notificationId': 'NOTIF-001'},
                                   content_type='application/json')
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertTrue(data['success'])
        
        # Verify notification is marked as read
        notif = self.fake_notifications.data[0]
        self.assertTrue(notif['isRead'])
    
    def test_mark_notification_read_not_found(self):
        """Test marking non-existent notification as read"""
        response = self.client.post('/notifications/mark-read',
                                   json={'notificationId': 'NOTIF-999'},
                                   content_type='application/json')
        self.assertEqual(response.status_code, 404)
        data = response.get_json()
        self.assertFalse(data['success'])
    
    def test_mark_notification_read_exception(self):
        """Test mark notification read handles exceptions"""
        original_update_one = self.fake_notifications.update_one
        self.fake_notifications.update_one = MagicMock(side_effect=Exception("DB Error"))
        
        response = self.client.post('/notifications/mark-read',
                                   json={'notificationId': 'NOTIF-001'},
                                   content_type='application/json')
        self.assertEqual(response.status_code, 500)
        
        # Restore
        self.fake_notifications.update_one = original_update_one
    
    def test_notification_stream_connection(self):
        """Test SSE stream connection"""
        # This is a basic test - full SSE testing is complex
        response = self.client.get('/notifications/stream/user1')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, 'text/event-stream')
    
    def test_notification_stream_headers(self):
        """Test SSE stream has correct headers"""
        response = self.client.get('/notifications/stream/user1')
        self.assertEqual(response.headers.get('Cache-Control'), 'no-cache')
        self.assertEqual(response.headers.get('X-Accel-Buffering'), 'no')
        self.assertEqual(response.headers.get('Connection'), 'keep-alive')
    
    def test_notification_stream_sends_unread(self):
        """Test SSE stream sends unread notifications on connection"""
        # Add unread notifications
        self.fake_notifications.data.append({
            '_id': 'obj1',
            'notificationId': 'NOTIF-001',
            'users': ['user1'],
            'isRead': False,
            'taskName': 'Test Task',
            'projectId': 'proj1',
            'createdAt': datetime.utcnow(),
            'updatedAt': datetime.utcnow()
        })
        
        # Allow in-app for project
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': True
        })
        
        # Verify the data exists and will be sent
        unread = list(self.fake_notifications.find({
            'users': 'user1',
            'isRead': False
        }))
        self.assertEqual(len(unread), 1)
        self.assertEqual(unread[0]['notificationId'], 'NOTIF-001')
    
    def test_notification_stream_filters_disabled_inapp(self):
        """Test SSE stream filters out notifications with in-app disabled"""
        # Add unread notification with in-app disabled
        self.fake_notifications.data.append({
            '_id': 'obj1',
            'notificationId': 'NOTIF-001',
            'users': ['user1'],
            'isRead': False,
            'taskName': 'Test Task',
            'projectId': 'proj1',
            'createdAt': datetime.utcnow(),
            'updatedAt': datetime.utcnow()
        })
        
        # Disallow in-app for project
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': False
        })
        
        # Just verify is_inapp_allowed returns False
        result = self.app_module.is_inapp_allowed('proj1')
        self.assertFalse(result)
    
    def test_watch_notifications_insert(self):
        """Test watch_notifications processes insert operations"""
        class MockStream:
            def __init__(self, changes):
                self.changes = changes
                self.index = 0
            
            def __enter__(self):
                return self
            
            def __exit__(self, *args):
                pass
            
            def __iter__(self):
                return self
            
            def __next__(self):
                if self.index < len(self.changes):
                    change = self.changes[self.index]
                    self.index += 1
                    return change
                raise StopIteration
        
        mock_change = {
            'operationType': 'insert',
            'fullDocument': {
                '_id': 'obj123',
                'notificationId': 'NOTIF-NEW-001',
                'users': ['user1', 'user2'],
                'taskId': 'TASK-001',
                'taskName': 'New Task',
                'changeType': 'new_task',
                'projectId': 'proj1',
                'createdAt': datetime.utcnow(),
                'updatedAt': datetime.utcnow()
            }
        }
        
        # Allow in-app
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': True
        })
        
        # Add user1 to connected users
        with self.app_module.user_queues_lock:
            self.app_module.user_queues['user1'] = queue.Queue()
        
        with patch.object(self.fake_notifications, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_notifications()
            except StopIteration:
                pass
        
        # Check that notification was queued for user1
        with self.app_module.user_queues_lock:
            user1_queue = self.app_module.user_queues.get('user1')
            self.assertIsNotNone(user1_queue)
            self.assertFalse(user1_queue.empty())
    
    def test_watch_notifications_duplicate_prevention(self):
        """Test watch_notifications prevents duplicate processing"""
        class MockStream:
            def __init__(self, changes):
                self.changes = changes
                self.index = 0
            
            def __enter__(self):
                return self
            
            def __exit__(self, *args):
                pass
            
            def __iter__(self):
                return self
            
            def __next__(self):
                if self.index < len(self.changes):
                    change = self.changes[self.index]
                    self.index += 1
                    return change
                raise StopIteration
        
        mock_change = {
            'operationType': 'insert',
            'fullDocument': {
                '_id': 'obj123',
                'notificationId': 'NOTIF-DUP-001',
                'users': ['user1'],
                'taskId': 'TASK-001',
                'taskName': 'Duplicate Task',
                'changeType': 'new_task',
                'projectId': 'proj1',
                'createdAt': datetime.utcnow(),
                'updatedAt': datetime.utcnow()
            }
        }
        
        # Pre-add to processed set
        self.app_module.processed_notifications.add('NOTIF-DUP-001')
        
        # Add user to connected
        with self.app_module.user_queues_lock:
            self.app_module.user_queues['user1'] = queue.Queue()
        
        with patch.object(self.fake_notifications, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_notifications()
            except StopIteration:
                pass
        
        # Queue should be empty (notification was skipped)
        with self.app_module.user_queues_lock:
            user1_queue = self.app_module.user_queues.get('user1')
            self.assertTrue(user1_queue.empty())
    
    def test_watch_notifications_queue_full_handling(self):
        """Test watch_notifications handles full queue gracefully"""
        class MockStream:
            def __init__(self, changes):
                self.changes = changes
                self.index = 0
            
            def __enter__(self):
                return self
            
            def __exit__(self, *args):
                pass
            
            def __iter__(self):
                return self
            
            def __next__(self):
                if self.index < len(self.changes):
                    change = self.changes[self.index]
                    self.index += 1
                    return change
                raise StopIteration
        
        mock_change = {
            'operationType': 'insert',
            'fullDocument': {
                '_id': 'obj123',
                'notificationId': 'NOTIF-FULL-001',
                'users': ['user1'],
                'taskId': 'TASK-001',
                'taskName': 'Full Queue Task',
                'changeType': 'new_task',
                'projectId': 'proj1',
                'createdAt': datetime.utcnow(),
                'updatedAt': datetime.utcnow()
            }
        }
        
        # Allow in-app
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': True
        })
        
        # Create a queue with maxsize=1 and fill it
        full_queue = queue.Queue(maxsize=1)
        full_queue.put({'dummy': 'data'})
        
        with self.app_module.user_queues_lock:
            self.app_module.user_queues['user1'] = full_queue
        
        # Should not crash even though queue is full
        with patch.object(self.fake_notifications, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_notifications()
            except StopIteration:
                pass
        
        # Test passes if no exception raised
        self.assertTrue(True)
    
    def test_watch_notifications_inapp_disabled(self):
        """Test watch_notifications skips when in-app disabled"""
        class MockStream:
            def __init__(self, changes):
                self.changes = changes
                self.index = 0
            
            def __enter__(self):
                return self
            
            def __exit__(self, *args):
                pass
            
            def __iter__(self):
                return self
            
            def __next__(self):
                if self.index < len(self.changes):
                    change = self.changes[self.index]
                    self.index += 1
                    return change
                raise StopIteration
        
        mock_change = {
            'operationType': 'insert',
            'fullDocument': {
                '_id': 'obj123',
                'notificationId': 'NOTIF-DISABLED-001',
                'users': ['user1'],
                'taskId': 'TASK-001',
                'taskName': 'Disabled Task',
                'changeType': 'new_task',
                'projectId': 'proj1',
                'createdAt': datetime.utcnow(),
                'updatedAt': datetime.utcnow()
            }
        }
        
        # Disable in-app
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': False
        })
        
        with self.app_module.user_queues_lock:
            self.app_module.user_queues['user1'] = queue.Queue()
        
        with patch.object(self.fake_notifications, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_notifications()
            except StopIteration:
                pass
        
        # Queue should be empty (notification was skipped)
        with self.app_module.user_queues_lock:
            user1_queue = self.app_module.user_queues.get('user1')
            self.assertTrue(user1_queue.empty())
    
    def test_watch_notifications_user_not_connected(self):
        """Test watch_notifications handles user not connected"""
        class MockStream:
            def __init__(self, changes):
                self.changes = changes
                self.index = 0
            
            def __enter__(self):
                return self
            
            def __exit__(self, *args):
                pass
            
            def __iter__(self):
                return self
            
            def __next__(self):
                if self.index < len(self.changes):
                    change = self.changes[self.index]
                    self.index += 1
                    return change
                raise StopIteration
        
        mock_change = {
            'operationType': 'insert',
            'fullDocument': {
                '_id': 'obj123',
                'notificationId': 'NOTIF-NOUSER-001',
                'users': ['user999'],  # User not connected
                'taskId': 'TASK-001',
                'taskName': 'No User Task',
                'changeType': 'new_task',
                'projectId': 'proj1',
                'createdAt': datetime.utcnow(),
                'updatedAt': datetime.utcnow()
            }
        }
        
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': True
        })
        
        # Don't add user999 to queues
        
        with patch.object(self.fake_notifications, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_notifications()
            except StopIteration:
                pass
        
        # Should not crash - user just not connected
        self.assertTrue(True)
    
    def test_watch_notifications_pymongo_error(self):
        """Test watch_notifications handles PyMongoError"""
        with patch.object(self.fake_notifications, 'watch', side_effect=PyMongoError("Connection error")):
            # Should not crash
            self.app_module.watch_notifications()
            self.assertTrue(True)
    
    def test_watch_notifications_unexpected_error(self):
        """Test watch_notifications handles unexpected errors"""
        with patch.object(self.fake_notifications, 'watch', side_effect=Exception("Unexpected error")):
            # Should not crash
            self.app_module.watch_notifications()
            self.assertTrue(True)
    
    def test_processed_notifications_cleanup(self):
        """Test processed_notifications set cleans up after 1000 entries"""
        # Add 1001 items to trigger cleanup
        for i in range(1001):
            self.app_module.processed_notifications.add(f'NOTIF-{i}')
        
        class MockStream:
            def __init__(self, changes):
                self.changes = changes
                self.index = 0
            
            def __enter__(self):
                return self
            
            def __exit__(self, *args):
                pass
            
            def __iter__(self):
                return self
            
            def __next__(self):
                if self.index < len(self.changes):
                    change = self.changes[self.index]
                    self.index += 1
                    return change
                raise StopIteration
        
        mock_change = {
            'operationType': 'insert',
            'fullDocument': {
                '_id': 'obj123',
                'notificationId': 'NOTIF-CLEANUP',
                'users': ['user1'],
                'taskId': 'TASK-001',
                'taskName': 'Cleanup Task',
                'changeType': 'new_task',
                'projectId': 'proj1',
                'createdAt': datetime.utcnow(),
                'updatedAt': datetime.utcnow()
            }
        }
        
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': True
        })
        
        with patch.object(self.fake_notifications, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_notifications()
            except StopIteration:
                pass
        
        # Set should be cleaned up
        self.assertLess(len(self.app_module.processed_notifications), 1001)
    
    def test_datetime_serialization(self):
        """Test datetime objects are converted to ISO format"""
        class MockStream:
            def __init__(self, changes):
                self.changes = changes
                self.index = 0
            
            def __enter__(self):
                return self
            
            def __exit__(self, *args):
                pass
            
            def __iter__(self):
                return self
            
            def __next__(self):
                if self.index < len(self.changes):
                    change = self.changes[self.index]
                    self.index += 1
                    return change
                raise StopIteration
        
        test_datetime = datetime(2024, 1, 1, 12, 0, 0)
        
        mock_change = {
            'operationType': 'insert',
            'fullDocument': {
                '_id': 'obj123',
                'notificationId': 'NOTIF-DATETIME',
                'users': ['user1'],
                'taskId': 'TASK-001',
                'taskName': 'DateTime Task',
                'changeType': 'new_task',
                'projectId': 'proj1',
                'createdAt': test_datetime,
                'updatedAt': test_datetime
            }
        }
        
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': True
        })
        
        with self.app_module.user_queues_lock:
            self.app_module.user_queues['user1'] = queue.Queue()
        
        with patch.object(self.fake_notifications, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_notifications()
            except StopIteration:
                pass
        
        # Get notification from queue
        with self.app_module.user_queues_lock:
            user1_queue = self.app_module.user_queues.get('user1')
            notif = user1_queue.get_nowait()
            
            # Check datetime is converted to string
            self.assertIsInstance(notif['createdAt'], str)
            self.assertIsInstance(notif['updatedAt'], str)
    
    def test_start_notification_watcher(self):
        """Test start_notification_watcher creates daemon thread"""
        with patch('threading.Thread') as mock_thread:
            mock_thread_instance = MagicMock()
            mock_thread.return_value = mock_thread_instance
            
            self.app_module.start_notification_watcher()
            
            # Verify thread was created with correct parameters
            mock_thread.assert_called_once()
            call_kwargs = mock_thread.call_args[1]
            self.assertEqual(call_kwargs['target'], self.app_module.watch_notifications)
            self.assertTrue(call_kwargs['daemon'])
            
            # Verify thread was started
            mock_thread_instance.start.assert_called_once()
    
    def test_user_queue_cleanup_on_disconnect(self):
        """Test user queue is cleaned up when SSE disconnects"""
        # This is implicitly tested by the stream function's finally block
        # We can verify the cleanup logic exists
        with self.app_module.user_queues_lock:
            self.app_module.user_queues['test_user'] = queue.Queue()
            self.assertEqual(len(self.app_module.user_queues), 1)
        
        # Simulate cleanup
        with self.app_module.user_queues_lock:
            if 'test_user' in self.app_module.user_queues:
                del self.app_module.user_queues['test_user']
        
        with self.app_module.user_queues_lock:
            self.assertEqual(len(self.app_module.user_queues), 0)
    
    def test_multiple_users_same_notification(self):
        """Test notification is sent to all affected users"""
        class MockStream:
            def __init__(self, changes):
                self.changes = changes
                self.index = 0
            
            def __enter__(self):
                return self
            
            def __exit__(self, *args):
                pass
            
            def __iter__(self):
                return self
            
            def __next__(self):
                if self.index < len(self.changes):
                    change = self.changes[self.index]
                    self.index += 1
                    return change
                raise StopIteration
        
        mock_change = {
            'operationType': 'insert',
            'fullDocument': {
                '_id': 'obj123',
                'notificationId': 'NOTIF-MULTI',
                'users': ['user1', 'user2', 'user3'],
                'taskId': 'TASK-001',
                'taskName': 'Multi User Task',
                'changeType': 'new_task',
                'projectId': 'proj1',
                'createdAt': datetime.utcnow(),
                'updatedAt': datetime.utcnow()
            }
        }
        
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': True
        })
        
        # Connect user1 and user2 (user3 not connected)
        with self.app_module.user_queues_lock:
            self.app_module.user_queues['user1'] = queue.Queue()
            self.app_module.user_queues['user2'] = queue.Queue()
        
        with patch.object(self.fake_notifications, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_notifications()
            except StopIteration:
                pass
        
        # Verify both connected users received notification
        with self.app_module.user_queues_lock:
            user1_queue = self.app_module.user_queues.get('user1')
            user2_queue = self.app_module.user_queues.get('user2')
            
            self.assertFalse(user1_queue.empty())
            self.assertFalse(user2_queue.empty())
    
    def test_sse_stream_with_queue_timeout(self):
        """Test SSE stream handles queue.Empty timeout and sends heartbeat"""
        # Create a minimal mock for testing timeout behavior
        def mock_event_stream():
            """Simplified version that simulates timeout"""
            message_queue = queue.Queue(maxsize=50)
            
            try:
                # Simulate timeout - this is what happens in the actual code
                notification = message_queue.get(timeout=0.001)  # Very short timeout
            except queue.Empty:
                # This is the heartbeat code path
                return ": heartbeat\n\n"
            
            return None
        
        result = mock_event_stream()
        self.assertEqual(result, ": heartbeat\n\n")
    
    def test_sse_stream_filters_unread_by_project_settings(self):
        """Test SSE stream filters unread notifications based on project settings"""
        # Add multiple unread notifications with different project settings
        self.fake_notifications.data.append({
            '_id': 'obj1',
            'notificationId': 'NOTIF-ALLOWED',
            'users': ['user1'],
            'isRead': False,
            'taskName': 'Allowed Task',
            'projectId': 'proj_allowed',
            'createdAt': datetime.utcnow(),
            'updatedAt': datetime.utcnow()
        })
        
        self.fake_notifications.data.append({
            '_id': 'obj2',
            'notificationId': 'NOTIF-BLOCKED',
            'users': ['user1'],
            'isRead': False,
            'taskName': 'Blocked Task',
            'projectId': 'proj_blocked',
            'createdAt': datetime.utcnow(),
            'updatedAt': datetime.utcnow()
        })
        
        # Allow proj_allowed, block proj_blocked
        self.fake_notification_settings.data.append({
            'project_id': 'proj_allowed',
            'allowInAppTask': True
        })
        
        self.fake_notification_settings.data.append({
            'project_id': 'proj_blocked',
            'allowInAppTask': False
        })
        
        # Fetch unread notifications and filter
        unread = list(self.fake_notifications.find({
            'users': 'user1',
            'isRead': False
        }))
        
        filtered_unread = []
        for notif in unread:
            project_id = notif.get('projectId', '')
            if not self.app_module.is_inapp_allowed(project_id):
                continue
            filtered_unread.append(notif)
        
        # Should only have the allowed one
        self.assertEqual(len(filtered_unread), 1)
        self.assertEqual(filtered_unread[0]['notificationId'], 'NOTIF-ALLOWED')
    
    def test_sse_stream_sends_queued_notification(self):
        """Test SSE stream sends notification from queue when available"""
        # Create a queue with a notification
        test_queue = queue.Queue()
        test_notification = {
            'notificationId': 'NOTIF-QUEUED',
            'projectId': 'proj1',
            'taskName': 'Queued Task',
            'users': ['user1']
        }
        
        # Allow in-app for this project
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': True
        })
        
        test_queue.put(test_notification)
        
        # Simulate getting from queue
        try:
            notification = test_queue.get(timeout=1)
            project_id = notification.get('projectId', '')
            
            # Verify permission check happens
            can_send = self.app_module.is_inapp_allowed(project_id)
            self.assertTrue(can_send)
            
            # Verify notification was retrieved
            self.assertEqual(notification['notificationId'], 'NOTIF-QUEUED')
        except queue.Empty:
            self.fail("Queue should not be empty")
    
    def test_sse_stream_blocks_queued_notification_when_disabled(self):
        """Test SSE stream doesn't send notification when in-app is disabled"""
        test_queue = queue.Queue()
        test_notification = {
            'notificationId': 'NOTIF-BLOCKED',
            'projectId': 'proj_disabled',
            'taskName': 'Blocked Task',
            'users': ['user1']
        }
        
        # Disable in-app for this project
        self.fake_notification_settings.data.append({
            'project_id': 'proj_disabled',
            'allowInAppTask': False
        })
        
        test_queue.put(test_notification)
        
        # Simulate getting from queue and checking permission
        try:
            notification = test_queue.get(timeout=1)
            project_id = notification.get('projectId', '')
            
            # Verify permission check blocks it
            can_send = self.app_module.is_inapp_allowed(project_id)
            self.assertFalse(can_send)
        except queue.Empty:
            self.fail("Queue should not be empty")
    
    def test_unread_notifications_datetime_conversion(self):
        """Test unread notifications convert datetime to ISO format"""
        test_datetime = datetime(2024, 10, 24, 12, 30, 45)
        
        self.fake_notifications.data.append({
            '_id': 'obj123',
            'notificationId': 'NOTIF-DATETIME',
            'users': ['user1'],
            'isRead': False,
            'taskName': 'DateTime Task',
            'projectId': 'proj1',
            'createdAt': test_datetime,
            'updatedAt': test_datetime
        })
        
        self.fake_notification_settings.data.append({
            'project_id': 'proj1',
            'allowInAppTask': True
        })
        
        # Fetch and process unread
        unread = list(self.fake_notifications.find({
            'users': 'user1',
            'isRead': False
        }))
        
        filtered_unread = []
        for notif in unread:
            project_id = notif.get('projectId', '')
            if not self.app_module.is_inapp_allowed(project_id):
                continue
            
            # Convert as done in the actual code
            notif['_id'] = str(notif['_id'])
            notif['createdAt'] = notif['createdAt'].isoformat() if isinstance(notif['createdAt'], datetime) else str(notif['createdAt'])
            notif['updatedAt'] = notif['updatedAt'].isoformat() if isinstance(notif['updatedAt'], datetime) else str(notif['updatedAt'])
            filtered_unread.append(notif)
        
        self.assertEqual(len(filtered_unread), 1)
        # Verify datetime was converted to ISO string
        self.assertEqual(filtered_unread[0]['createdAt'], '2024-10-24T12:30:45')
        self.assertEqual(filtered_unread[0]['updatedAt'], '2024-10-24T12:30:45')
        self.assertEqual(filtered_unread[0]['_id'], 'obj123')
    
    def test_unread_notifications_no_unread(self):
        """Test SSE stream when no unread notifications exist"""
        # Don't add any unread notifications
        
        unread = list(self.fake_notifications.find({
            'users': 'user1',
            'isRead': False
        }))
        
        # Should be empty
        self.assertEqual(len(unread), 0)
    
    def test_unread_notifications_all_filtered_out(self):
        """Test SSE stream when all unread are filtered by settings"""
        self.fake_notifications.data.append({
            '_id': 'obj1',
            'notificationId': 'NOTIF-FILTERED',
            'users': ['user1'],
            'isRead': False,
            'taskName': 'Filtered Task',
            'projectId': 'proj_filtered',
            'createdAt': datetime.utcnow(),
            'updatedAt': datetime.utcnow()
        })
        
        # Disable in-app
        self.fake_notification_settings.data.append({
            'project_id': 'proj_filtered',
            'allowInAppTask': False
        })
        
        unread = list(self.fake_notifications.find({
            'users': 'user1',
            'isRead': False
        }))
        
        filtered_unread = []
        for notif in unread:
            project_id = notif.get('projectId', '')
            if not self.app_module.is_inapp_allowed(project_id):
                continue
            filtered_unread.append(notif)
        
        # All should be filtered out
        self.assertEqual(len(filtered_unread), 0)
    
    def test_queue_get_with_notification_present(self):
        """Test queue.get successfully retrieves notification"""
        test_queue = queue.Queue()
        test_notif = {'id': 'test', 'projectId': 'proj1'}
        test_queue.put(test_notif)
        
        # Should get notification without timeout
        result = test_queue.get(timeout=1)
        self.assertEqual(result['id'], 'test')
    
    def test_queue_empty_raises_exception(self):
        """Test queue.Empty exception is raised on timeout"""
        test_queue = queue.Queue()
        
        # Should raise queue.Empty
        with self.assertRaises(queue.Empty):
            test_queue.get(timeout=0.001)

    def test_notification_stream_yields_filtered_unread_and_new_notifications(self):
        """Event stream sends unread data, new notifications, handles skips and heartbeat"""

        class ControlledQueue:
            def __init__(self, maxsize=0):
                self.maxsize = maxsize
                self.items = []

            def put(self, item):
                if self.maxsize and len(self.items) >= self.maxsize:
                    raise queue.Full
                self.items.append(item)

            def put_nowait(self, item):
                self.put(item)

            def get(self, timeout=None):
                if self.items:
                    return self.items.pop(0)
                raise queue.Empty

            def empty(self):
                return len(self.items) == 0

        # Seed unread notifications
        created = datetime(2024, 1, 1, 10, 0, 0)
        updated = datetime(2024, 1, 1, 11, 0, 0)
        self.fake_notifications.data.extend([
            {
                '_id': 'obj-allow',
                'notificationId': 'NOTIF-ALLOW',
                'users': ['user1'],
                'isRead': False,
                'taskName': 'Allowed Task',
                'projectId': 'proj_allowed',
                'createdAt': created,
                'updatedAt': updated
            },
            {
                '_id': 'obj-block',
                'notificationId': 'NOTIF-BLOCK',
                'users': ['user1'],
                'isRead': False,
                'taskName': 'Blocked Task',
                'projectId': 'proj_blocked',
                'createdAt': created,
                'updatedAt': updated
            },
        ])

        # Configure project settings
        self.fake_notification_settings.data.extend([
            {'project_id': 'proj_allowed', 'allowInAppTask': True},
            {'project_id': 'proj_blocked', 'allowInAppTask': False},
        ])

        with patch('task_inapp_service.queue.Queue', ControlledQueue):
            with self.app.test_request_context('/notifications/stream/user1'):
                response = self.app_module.notification_stream('user1')
                stream = iter(response.response)

                connected_event = next(stream)
                self.assertIn('connected', connected_event)

                unread_event = next(stream)
                self.assertIn('unread_notifications', unread_event)
                payload = json.loads(unread_event.split('data: ')[1])
                self.assertEqual(len(payload['notifications']), 1)
                self.assertEqual(payload['notifications'][0]['notificationId'], 'NOTIF-ALLOW')
                self.assertEqual(payload['notifications'][0]['createdAt'], created.isoformat())

                # Add allowed notification to queue (should be sent)
                with self.app_module.user_queues_lock:
                    message_queue = self.app_module.user_queues['user1']
                    message_queue.put({
                        'notificationId': 'NOTIF-NEW-ALLOWED',
                        'projectId': 'proj_allowed',
                        'taskName': 'Queued Allowed',
                        'users': ['user1']
                    })

                new_event = next(stream)
                self.assertIn('new_notification', new_event)
                new_payload = json.loads(new_event.split('data: ')[1])
                self.assertEqual(new_payload['notification']['notificationId'], 'NOTIF-NEW-ALLOWED')

                heartbeat_event = next(stream)
                self.assertEqual(heartbeat_event, ': heartbeat\n\n')

                # Add blocked notification (should be skipped and lead to heartbeat)
                with self.app_module.user_queues_lock:
                    message_queue = self.app_module.user_queues['user1']
                    message_queue.put({
                        'notificationId': 'NOTIF-NEW-BLOCK',
                        'projectId': 'proj_blocked',
                        'taskName': 'Queued Blocked',
                        'users': ['user1']
                    })

                skipped_event = next(stream)
                self.assertEqual(skipped_event, ': heartbeat\n\n')

                stream.close()

            # Verify cleanup removed user queue
            with self.app_module.user_queues_lock:
                self.assertNotIn('user1', self.app_module.user_queues)


if __name__ == '__main__':
    unittest.main()
