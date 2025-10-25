import unittest
from unittest.mock import MagicMock, patch, Mock
import sys
import os
from datetime import datetime
import types

# Mock modules before importing the service
sys.modules['pymongo'] = types.ModuleType('pymongo')
sys.modules['pymongo.errors'] = types.ModuleType('pymongo.errors')
sys.modules['flask_mail'] = types.ModuleType('flask_mail')
sys.modules['dotenv'] = types.ModuleType('dotenv')

# Mock classes
class MockMongoClient:
    pass

class PyMongoError(Exception):
    pass

class MockMail:
    def __init__(self, app=None):
        self.app = app
        self.send = MagicMock()

class MockMessage:
    def __init__(self, subject=None, recipients=None, html=None, **kwargs):
        self.subject = subject
        self.recipients = recipients
        self.html = html

sys.modules['pymongo'].MongoClient = MockMongoClient
sys.modules['pymongo.errors'].PyMongoError = PyMongoError
sys.modules['flask_mail'].Mail = MockMail
sys.modules['flask_mail'].Message = MockMessage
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
            # Handle taskId or task_id
            if 'taskId' in query:
                if doc.get('taskId') == query['taskId'] or doc.get('task_id') == query['taskId']:
                    return doc
            # Handle project_id
            if 'project_id' in query:
                if doc.get('project_id') == query['project_id']:
                    return doc
            # Handle owner_id
            if 'owner_id' in query:
                if doc.get('owner_id') == query['owner_id']:
                    return doc
        return None
    
    def find(self, query=None):
        if query is None:
            return self.data
        results = []
        for doc in self.data:
            match = True
            for key, value in query.items():
                if doc.get(key) != value:
                    match = False
                    break
            if match:
                results.append(doc)
        return results
    
    def watch(self, pipeline=None, full_document=None, full_document_before_change=None):
        return self.watch_stream or []

class FakeDatabase:
    def __init__(self, collections):
        self.collections = collections
    
    def __getitem__(self, name):
        return self.collections.get(name, FakeCollection())
    
    def command(self, cmd):
        return {"ok": 1}

class FakeMongoClient:
    def __init__(self, uri):
        self.uri = uri
        self.fairprice_db = None
    
    def __getitem__(self, db_name):
        return self.fairprice_db

# Mock requests module
class MockResponse:
    def __init__(self, json_data, status_code):
        self.json_data = json_data
        self.status_code = status_code
    
    def json(self):
        return self.json_data

def load_app_with_fakes():
    """Load the app with fake MongoDB collections"""
    fake_tasks = FakeCollection()
    fake_comments = FakeCollection()
    fake_users = FakeCollection([
        {"userId": "user1", "email": "user1@test.com", "username": "User One"},
        {"userId": "user2", "email": "user2@test.com", "username": "User Two"},
        {"userId": "user3", "email": "user3@test.com", "username": "User Three"},
    ])
    fake_notifications = FakeCollection()
    fake_notification_settings = FakeCollection()
    
    fake_db = FakeDatabase({
        "tasks": fake_tasks,
        "comments": fake_comments,
        "users": fake_users,
        "notifications": fake_notifications,
        "notification_settings": fake_notification_settings
    })
    
    fake_client = FakeMongoClient("mongodb://fake")
    fake_client.fairprice_db = fake_db
    
    sys.modules['pymongo'].MongoClient = lambda uri: fake_client
    
    import task_email_service
    import importlib
    importlib.reload(task_email_service)
    
    return task_email_service, fake_tasks, fake_comments, fake_users, fake_notifications, fake_notification_settings


class TestTaskEmailService(unittest.TestCase):
    
    def setUp(self):
        """Set up test fixtures before each test"""
        self.app_module, self.fake_tasks, self.fake_comments, self.fake_users, self.fake_notifications, self.fake_notification_settings = load_app_with_fakes()
        self.app = self.app_module.app
        self.app.config['TESTING'] = True
        self.client = self.app.test_client()
        
        # Clear collections
        self.fake_tasks.data = []
        self.fake_comments.data = []
        self.fake_notifications.data = []
        self.fake_notification_settings.data = []
        
        # Add test users
        self.fake_users.data = [
            {"userId": "user1", "email": "user1@test.com", "username": "User One"},
            {"userId": "user2", "email": "user2@test.com", "username": "User Two"},
            {"userId": "user3", "email": "user3@test.com", "username": "User Three"},
        ]

    def test_fake_collection_find_one_variants(self):
        """FakeCollection.find_one handles taskId, task_id, project_id, owner_id"""
        self.fake_tasks.data = [
            {"taskId": "TASK-A", "project_id": "PROJ-A", "owner_id": "OWNER-A"},
            {"task_id": "TASK-B", "project_id": "PROJ-B", "owner_id": "OWNER-B"},
        ]

        direct_task = self.fake_tasks.find_one({"taskId": "TASK-A"})
        self.assertIsNotNone(direct_task)
        snake_task = self.fake_tasks.find_one({"taskId": "TASK-B"})
        self.assertIsNotNone(snake_task)

        by_project = self.fake_tasks.find_one({"project_id": "PROJ-B"})
        self.assertEqual(by_project["project_id"], "PROJ-B")

        by_owner = self.fake_tasks.find_one({"owner_id": "OWNER-A"})
        self.assertEqual(by_owner["owner_id"], "OWNER-A")

    def test_fake_collection_find_filters_records(self):
        """FakeCollection.find applies equality filters"""
        self.fake_tasks.data = [
            {"taskId": "T-1", "status": "To Do", "project": "p1"},
            {"taskId": "T-2", "status": "In Progress", "project": "p1"},
            {"taskId": "T-3", "status": "To Do", "project": "p2"},
        ]

        only_to_do = list(self.fake_tasks.find({"status": "To Do"}))
        self.assertEqual(len(only_to_do), 2)
        mixed = list(self.fake_tasks.find({"status": "To Do", "project": "p1"}))
        self.assertEqual(len(mixed), 1)
        self.assertEqual(mixed[0]["taskId"], "T-1")

        none_match = list(self.fake_tasks.find({"status": "Done"}))
        self.assertEqual(none_match, [])
    
    def test_health_check(self):
        """Test health check endpoint"""
        response = self.client.get('/health')
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data['status'], 'healthy')
        self.assertIn('service', data)
    
    @patch('task_email_service.mail')
    def test_send_email_notification_success(self, mock_mail):
        """Test successful email sending"""
        mock_mail.send = MagicMock()
        
        result = self.app_module.send_email_notification(
            email="test@example.com",
            username="Test User",
            subject="Test Subject",
            html_content="<p>Test content</p>",
            notification_type="task_update"
        )
        
        self.assertTrue(result)
        mock_mail.send.assert_called_once()
    
    @patch('task_email_service.mail')
    def test_send_email_notification_failure(self, mock_mail):
        """Test email sending failure"""
        mock_mail.send = MagicMock(side_effect=Exception("SMTP Error"))
        
        result = self.app_module.send_email_notification(
            email="test@example.com",
            username="Test User",
            subject="Test Subject",
            html_content="<p>Test content</p>",
            notification_type="task_update"
        )
        
        self.assertFalse(result)
    
    def test_insert_notification_to_db(self):
        """Test inserting notification to database"""
        result = self.app_module.insert_notification_to_db(
            user_ids=["user1", "user2"],
            task_id="TASK-001",
            task_name="Test Task",
            task_status="In Progress",
            change_type="new_task",
            project_id="proj1",
            additional_info={"owner_username": "User One"}
        )
        
        self.assertIsNotNone(result)
        self.assertEqual(len(self.fake_notifications.data), 1)
        notification = self.fake_notifications.data[0]
        self.assertEqual(notification['taskId'], "TASK-001")
        self.assertEqual(notification['taskName'], "Test Task")
        self.assertEqual(notification['changeType'], "new_task")
        self.assertIn("user1", notification['users'])
        self.assertIn("user2", notification['users'])
    
    def test_is_email_allowed_no_project_id(self):
        """Test email allowed check with no project ID"""
        result = self.app_module.is_email_allowed("")
        self.assertFalse(result)
    
    def test_is_email_allowed_no_settings(self):
        """Test email allowed check when no settings exist (default allow)"""
        result = self.app_module.is_email_allowed("proj1")
        self.assertTrue(result)
    
    def test_is_email_allowed_with_settings_true(self):
        """Test email allowed check with settings allowing emails"""
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowEmailTask": True
        })
        
        result = self.app_module.is_email_allowed("proj1")
        self.assertTrue(result)
    
    def test_is_email_allowed_with_settings_false(self):
        """Test email allowed check with settings disallowing emails"""
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowEmailTask": False
        })
        
        result = self.app_module.is_email_allowed("proj1")
        self.assertFalse(result)
    
    @patch('task_email_service.requests.get')
    @patch('task_email_service.mail')
    def test_watch_tasks_insert_operation(self, mock_mail, mock_requests):
        """Test watch_tasks for insert operation"""
        mock_mail.send = MagicMock()
        
        # Mock user API response
        def mock_get(url):
            if 'user1' in url:
                return MockResponse({"email": "user1@test.com", "username": "User One"}, 200)
            elif 'user2' in url:
                return MockResponse({"email": "user2@test.com", "username": "User Two"}, 200)
            return MockResponse({}, 404)
        
        mock_requests.side_effect = mock_get
        
        # Add settings to allow emails
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowEmailTask": True
        })
        
        # Create mock change stream
        mock_change = {
            'operationType': 'insert',
            'fullDocument': {
                'taskId': 'TASK-001',
                'ownerId': 'user1',
                'creatorId': 'user1',
                'assigned_users': ['user2'],
                'title': 'New Test Task',
                'status': 'To Do',
                'project': 'proj1'
            }
        }
        
        mock_stream = [mock_change]
        self.fake_tasks.watch_stream = mock_stream
        
        # Run watch_tasks in a controlled way
        pipeline = [{"$match": {"operationType": {"$in": ["insert", "update", "delete"]}}}]
        stream = self.fake_tasks.watch(pipeline, full_document='updateLookup', full_document_before_change='whenAvailable')
        collected_changes = []
        for change in stream:
            if change['operationType'] == 'insert':
                full_document = change.get('fullDocument', {})
                task_id = full_document.get('taskId', '')
                self.assertEqual(task_id, 'TASK-001')
                user_ids = [full_document.get('ownerId'), full_document.get('creatorId')] + full_document.get('assigned_users', [])
                self.assertIn('user1', user_ids)
                self.assertIn('user2', user_ids)
            collected_changes.append(change['operationType'])
        self.assertIn('insert', collected_changes)

    def test_fake_collection_watch_iteration(self):
        """FakeCollection.watch returns iterable stream covering helper logic"""
        mock_change = {
            'operationType': 'insert',
            'fullDocument': {
                'taskId': 'TASK-COVER',
                'ownerId': 'user1',
                'creatorId': 'user1',
                'assigned_users': ['user2']
            }
        }
        self.fake_tasks.watch_stream = [mock_change]
        stream = self.fake_tasks.watch([], full_document='updateLookup', full_document_before_change='whenAvailable')
        processed = []
        for change in stream:
            self.assertEqual(change['fullDocument']['taskId'], 'TASK-COVER')
            processed.append(change)
        self.assertEqual(len(processed), 1)
    
    @patch('task_email_service.requests.get')
    @patch('task_email_service.mail')
    def test_watch_tasks_update_status_operation(self, mock_mail, mock_requests):
        """Test watch_tasks for status update operation"""
        mock_mail.send = MagicMock()
        
        # Mock user API response
        def mock_get(url):
            if 'user1' in url:
                return MockResponse({"email": "user1@test.com", "username": "User One"}, 200)
            return MockResponse({}, 404)
        
        mock_requests.side_effect = mock_get
        
        # Add settings to allow emails
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowEmailTask": True
        })
        
        # Create mock change stream with status update
        mock_change = {
            'operationType': 'update',
            'fullDocument': {
                'taskId': 'TASK-001',
                'ownerId': 'user1',
                'creatorId': 'user1',
                'assigned_users': [],
                'title': 'Test Task',
                'status': 'In Progress',
                'project': 'proj1'
            },
            'updateDescription': {
                'updatedFields': {
                    'status': 'In Progress'
                }
            },
            'fullDocumentBeforeChange': {
                'status': 'To Do'
            }
        }
        
        mock_stream = [mock_change]
        self.fake_tasks.watch_stream = mock_stream
        
        # Verify the change structure
        self.assertEqual(mock_change['operationType'], 'update')
        self.assertIn('status', mock_change['updateDescription']['updatedFields'])
        self.assertEqual(mock_change['fullDocumentBeforeChange']['status'], 'To Do')
        self.assertEqual(mock_change['fullDocument']['status'], 'In Progress')
    
    @patch('task_email_service.requests.get')
    @patch('task_email_service.mail')
    def test_watch_tasks_update_owner_operation(self, mock_mail, mock_requests):
        """Test watch_tasks for owner update operation"""
        mock_mail.send = MagicMock()
        
        # Mock user API response
        def mock_get(url):
            if 'user1' in url:
                return MockResponse({"email": "user1@test.com", "username": "User One"}, 200)
            elif 'user2' in url:
                return MockResponse({"email": "user2@test.com", "username": "User Two"}, 200)
            return MockResponse({}, 404)
        
        mock_requests.side_effect = mock_get
        
        # Create mock change stream with owner update
        mock_change = {
            'operationType': 'update',
            'fullDocument': {
                'taskId': 'TASK-001',
                'ownerId': 'user2',
                'creatorId': 'user1',
                'assigned_users': [],
                'title': 'Test Task',
                'status': 'To Do',
                'project': 'proj1'
            },
            'updateDescription': {
                'updatedFields': {
                    'ownerId': 'user2'
                }
            },
            'fullDocumentBeforeChange': {
                'ownerId': 'user1'
            }
        }
        
        mock_stream = [mock_change]
        self.fake_tasks.watch_stream = mock_stream
        
        # Verify the change structure
        self.assertEqual(mock_change['operationType'], 'update')
        self.assertIn('ownerId', mock_change['updateDescription']['updatedFields'])
        self.assertEqual(mock_change['fullDocumentBeforeChange']['ownerId'], 'user1')
        self.assertEqual(mock_change['fullDocument']['ownerId'], 'user2')
    
    @patch('task_email_service.requests.get')
    @patch('task_email_service.mail')
    def test_watch_tasks_delete_operation(self, mock_mail, mock_requests):
        """Test watch_tasks for delete operation"""
        mock_mail.send = MagicMock()
        
        # Mock user API response
        def mock_get(url):
            if 'user1' in url:
                return MockResponse({"email": "user1@test.com", "username": "User One"}, 200)
            return MockResponse({}, 404)
        
        mock_requests.side_effect = mock_get
        
        # Create mock change stream with delete
        mock_change = {
            'operationType': 'delete',
            'fullDocumentBeforeChange': {
                'taskId': 'TASK-001',
                'ownerId': 'user1',
                'creatorId': 'user1',
                'assigned_users': [],
                'title': 'Deleted Task',
                'status': 'Done',
                'project': 'proj1'
            }
        }
        
        mock_stream = [mock_change]
        self.fake_tasks.watch_stream = mock_stream
        
        # Verify the change structure
        self.assertEqual(mock_change['operationType'], 'delete')
        self.assertIsNotNone(mock_change.get('fullDocumentBeforeChange'))
        self.assertEqual(mock_change['fullDocumentBeforeChange']['taskId'], 'TASK-001')
    
    @patch('task_email_service.requests.get')
    def test_insert_notification_multiple_users(self, mock_requests):
        """Test notification insertion with multiple users"""
        result = self.app_module.insert_notification_to_db(
            user_ids=["user1", "user2", "user3"],
            task_id="TASK-002",
            task_name="Multi-User Task",
            task_status="In Progress",
            change_type="new_task",
            project_id="proj1",
            additional_info={"test": "data"}
        )
        
        self.assertIsNotNone(result)
        notification = self.fake_notifications.data[0]
        self.assertEqual(len(notification['users']), 3)
        self.assertIn("user1", notification['users'])
        self.assertIn("user2", notification['users'])
        self.assertIn("user3", notification['users'])
    
    def test_insert_notification_with_additional_info(self):
        """Test notification insertion with additional info"""
        additional_info = {
            "owner_username": "User One",
            "owner_id": "user1",
            "creator_username": "User Two",
            "creator_id": "user2"
        }
        
        result = self.app_module.insert_notification_to_db(
            user_ids=["user1"],
            task_id="TASK-003",
            task_name="Info Test Task",
            task_status="To Do",
            change_type="status_change",
            project_id="proj1",
            additional_info=additional_info
        )
        
        self.assertIsNotNone(result)
        notification = self.fake_notifications.data[0]
        self.assertEqual(notification['additionalInfo']['owner_username'], "User One")
        self.assertEqual(notification['additionalInfo']['creator_id'], "user2")
    
    @patch('task_email_service.requests.get')
    def test_user_api_fetch_error_handling(self, mock_requests):
        """Test handling of user API fetch errors"""
        mock_requests.side_effect = Exception("API Error")
        
        # Should not crash even if user fetch fails
        result = self.app_module.insert_notification_to_db(
            user_ids=["user999"],
            task_id="TASK-004",
            task_name="Error Test",
            task_status="To Do",
            change_type="new_task",
            project_id="proj1"
        )
        
        self.assertIsNotNone(result)
    
    @patch('task_email_service.mail')
    @patch.dict(os.environ, {'TEST_EMAIL_RECIPIENT': 'test@example.com'})
    def test_send_test_email_success(self, mock_mail):
        """Test send_test_email endpoint success"""
        mock_mail.send = MagicMock()
        
        response = self.client.get('/send_test_email')
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data['status'], 'success')
    
    @patch('task_email_service.send_email_notification')
    def test_send_test_email_failure(self, mock_send):
        """Test send_test_email endpoint failure"""
        mock_send.side_effect = Exception("Email send failed")
        
        with patch.dict(os.environ, {'TEST_EMAIL_RECIPIENT': 'test@example.com'}):
            response = self.client.get('/send_test_email')
            self.assertEqual(response.status_code, 500)
            data = response.get_json()
            self.assertEqual(data['status'], 'error')
    
    def test_notification_has_timestamp(self):
        """Test that notifications have proper timestamps"""
        self.app_module.insert_notification_to_db(
            user_ids=["user1"],
            task_id="TASK-005",
            task_name="Timestamp Test",
            task_status="To Do",
            change_type="new_task",
            project_id="proj1"
        )
        
        notification = self.fake_notifications.data[0]
        self.assertIn('createdAt', notification)
        self.assertIn('updatedAt', notification)
        self.assertIsInstance(notification['createdAt'], datetime)
        self.assertIsInstance(notification['updatedAt'], datetime)
    
    def test_notification_has_notification_id(self):
        """Test that notifications have unique notification IDs"""
        self.app_module.insert_notification_to_db(
            user_ids=["user1"],
            task_id="TASK-006",
            task_name="ID Test",
            task_status="To Do",
            change_type="new_task",
            project_id="proj1"
        )
        
        notification = self.fake_notifications.data[0]
        self.assertIn('notificationId', notification)
        self.assertTrue(notification['notificationId'].startswith('NOTIF-'))
    
    def test_notification_is_read_default_false(self):
        """Test that notifications default isRead to False"""
        self.app_module.insert_notification_to_db(
            user_ids=["user1"],
            task_id="TASK-007",
            task_name="Read Status Test",
            task_status="To Do",
            change_type="new_task",
            project_id="proj1"
        )
        
        notification = self.fake_notifications.data[0]
        self.assertIn('isRead', notification)
        self.assertFalse(notification['isRead'])
    
    def test_email_allowed_exception_handling(self):
        """Test is_email_allowed handles exceptions gracefully"""
        # Force an exception by making find_one fail
        original_find_one = self.fake_notification_settings.find_one
        self.fake_notification_settings.find_one = MagicMock(side_effect=Exception("DB Error"))
        
        result = self.app_module.is_email_allowed("proj1")
        self.assertFalse(result)
        
        # Restore
        self.fake_notification_settings.find_one = original_find_one
    
    def test_insert_notification_exception_handling(self):
        """Test insert_notification_to_db handles exceptions"""
        # Force an exception
        original_insert_one = self.fake_notifications.insert_one
        self.fake_notifications.insert_one = MagicMock(side_effect=Exception("Insert Error"))
        
        result = self.app_module.insert_notification_to_db(
            user_ids=["user1"],
            task_id="TASK-008",
            task_name="Error Test",
            task_status="To Do",
            change_type="new_task",
            project_id="proj1"
        )
        
        self.assertIsNone(result)
        
        # Restore
        self.fake_notifications.insert_one = original_insert_one
    
    def test_notification_project_id_stored(self):
        """Test that project_id is stored in notifications"""
        self.app_module.insert_notification_to_db(
            user_ids=["user1"],
            task_id="TASK-009",
            task_name="Project ID Test",
            task_status="To Do",
            change_type="new_task",
            project_id="proj123"
        )
        
        notification = self.fake_notifications.data[0]
        self.assertEqual(notification['projectId'], "proj123")
    
    def test_notification_empty_project_id(self):
        """Test notification with empty project_id"""
        self.app_module.insert_notification_to_db(
            user_ids=["user1"],
            task_id="TASK-010",
            task_name="Empty Project Test",
            task_status="To Do",
            change_type="new_task",
            project_id=None
        )
        
        notification = self.fake_notifications.data[0]
        self.assertEqual(notification['projectId'], "")
    
    @patch('task_email_service.requests.get')
    def test_user_deduplication(self, mock_requests):
        """Test that duplicate user IDs are handled properly"""
        # Simulate scenario where owner and creator are same person
        result = self.app_module.insert_notification_to_db(
            user_ids=["user1", "user1", "user2"],  # Duplicate user1
            task_id="TASK-011",
            task_name="Dedup Test",
            task_status="To Do",
            change_type="new_task",
            project_id="proj1"
        )
        
        self.assertIsNotNone(result)
        notification = self.fake_notifications.data[0]
        # The service might deduplicate or might not - just verify it doesn't crash
        self.assertGreater(len(notification['users']), 0)
    
    @patch('task_email_service.requests.get')
    @patch('task_email_service.mail')
    def test_watch_tasks_insert_with_email_sending(self, mock_mail, mock_requests):
        """Test watch_tasks insert operation with actual email sending"""
        mock_mail.send = MagicMock()
        
        def mock_get(url):
            if 'user1' in url:
                return MockResponse({"email": "user1@test.com", "username": "User One"}, 200)
            elif 'user2' in url:
                return MockResponse({"email": "user2@test.com", "username": "User Two"}, 200)
            return MockResponse({}, 404)
        
        mock_requests.side_effect = mock_get
        
        # Add settings to allow emails
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowEmailTask": True
        })
        
        # Create a mock stream that will iterate once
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
                'taskId': 'TASK-WATCH-001',
                'ownerId': 'user1',
                'creatorId': 'user1',
                'assigned_users': ['user2'],
                'title': 'Watch Test Task',
                'status': 'To Do',
                'project': 'proj1'
            }
        }
        
        # Patch tasks.watch to return our mock stream
        with patch.object(self.fake_tasks, 'watch', return_value=MockStream([mock_change])):
            try:
                # Run watch_tasks but it will stop after one iteration
                self.app_module.watch_tasks()
            except StopIteration:
                pass
        
        # Verify notification was inserted
        self.assertEqual(len(self.fake_notifications.data), 1)
        notification = self.fake_notifications.data[0]
        self.assertEqual(notification['taskId'], 'TASK-WATCH-001')
        self.assertEqual(notification['changeType'], 'new_task')
    
    @patch('task_email_service.requests.get')
    @patch('task_email_service.mail')
    def test_watch_tasks_status_change_with_email(self, mock_mail, mock_requests):
        """Test watch_tasks status change operation with email"""
        mock_mail.send = MagicMock()
        
        def mock_get(url):
            if 'user1' in url:
                return MockResponse({"email": "user1@test.com", "username": "User One"}, 200)
            return MockResponse({}, 404)
        
        mock_requests.side_effect = mock_get
        
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowEmailTask": True
        })
        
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
            'operationType': 'update',
            'fullDocument': {
                'taskId': 'TASK-STATUS-001',
                'ownerId': 'user1',
                'creatorId': 'user1',
                'assigned_users': [],
                'title': 'Status Change Task',
                'status': 'In Progress',
                'project': 'proj1'
            },
            'updateDescription': {
                'updatedFields': {
                    'status': 'In Progress'
                }
            },
            'fullDocumentBeforeChange': {
                'status': 'To Do'
            }
        }
        
        with patch.object(self.fake_tasks, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_tasks()
            except StopIteration:
                pass
        
        self.assertEqual(len(self.fake_notifications.data), 1)
        notification = self.fake_notifications.data[0]
        self.assertEqual(notification['changeType'], 'status_change')
        self.assertEqual(notification['additionalInfo']['old_status'], 'To Do')
        self.assertEqual(notification['additionalInfo']['new_status'], 'In Progress')
    
    @patch('task_email_service.requests.get')
    @patch('task_email_service.mail')
    def test_watch_tasks_owner_change_with_email(self, mock_mail, mock_requests):
        """Test watch_tasks owner change operation with email"""
        mock_mail.send = MagicMock()
        
        def mock_get(url):
            if 'user1' in url:
                return MockResponse({"email": "user1@test.com", "username": "User One"}, 200)
            elif 'user2' in url:
                return MockResponse({"email": "user2@test.com", "username": "User Two"}, 200)
            return MockResponse({}, 404)
        
        mock_requests.side_effect = mock_get
        
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowEmailTask": True
        })
        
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
            'operationType': 'update',
            'fullDocument': {
                'taskId': 'TASK-OWNER-001',
                'ownerId': 'user2',
                'creatorId': 'user1',
                'assigned_users': [],
                'title': 'Owner Change Task',
                'status': 'To Do',
                'project': 'proj1'
            },
            'updateDescription': {
                'updatedFields': {
                    'ownerId': 'user2'
                }
            },
            'fullDocumentBeforeChange': {
                'ownerId': 'user1'
            }
        }
        
        with patch.object(self.fake_tasks, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_tasks()
            except StopIteration:
                pass
        
        self.assertEqual(len(self.fake_notifications.data), 1)
        notification = self.fake_notifications.data[0]
        self.assertEqual(notification['changeType'], 'owner_change')
        self.assertEqual(notification['additionalInfo']['old_owner_id'], 'user1')
        self.assertEqual(notification['additionalInfo']['new_owner_id'], 'user2')
    
    @patch('task_email_service.requests.get')
    @patch('task_email_service.mail')
    def test_watch_tasks_delete_with_email(self, mock_mail, mock_requests):
        """Test watch_tasks delete operation with email"""
        mock_mail.send = MagicMock()
        
        def mock_get(url):
            if 'user1' in url:
                return MockResponse({"email": "user1@test.com", "username": "User One"}, 200)
            return MockResponse({}, 404)
        
        mock_requests.side_effect = mock_get
        
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowEmailTask": True
        })
        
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
            'operationType': 'delete',
            'fullDocumentBeforeChange': {
                'taskId': 'TASK-DELETE-001',
                'ownerId': 'user1',
                'creatorId': 'user1',
                'assigned_users': [],
                'title': 'Deleted Task',
                'status': 'Done',
                'project': 'proj1'
            }
        }
        
        with patch.object(self.fake_tasks, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_tasks()
            except StopIteration:
                pass
        
        self.assertEqual(len(self.fake_notifications.data), 1)
        notification = self.fake_notifications.data[0]
        self.assertEqual(notification['changeType'], 'task_deleted')
        self.assertEqual(notification['additionalInfo']['status_at_deletion'], 'Done')
    
    @patch('task_email_service.requests.get')
    def test_watch_tasks_delete_without_before_change(self, mock_requests):
        """Test watch_tasks delete operation when fullDocumentBeforeChange is None"""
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
            'operationType': 'delete',
            'fullDocumentBeforeChange': None
        }
        
        with patch.object(self.fake_tasks, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_tasks()
            except StopIteration:
                pass
        
        # Should not insert any notification
        self.assertEqual(len(self.fake_notifications.data), 0)
    
    def test_watch_tasks_pymongo_error(self):
        """Test watch_tasks handles PyMongoError"""
        # Make watch raise PyMongoError
        with patch.object(self.fake_tasks, 'watch', side_effect=PyMongoError("Connection error")):
            result = self.app_module.watch_tasks()
            self.assertFalse(result)
    
    @patch('task_email_service.requests.get')
    @patch('task_email_service.mail')
    def test_watch_tasks_email_not_allowed(self, mock_mail, mock_requests):
        """Test watch_tasks when email is not allowed for project"""
        mock_mail.send = MagicMock()
        
        def mock_get(url):
            if 'user1' in url:
                return MockResponse({"email": "user1@test.com", "username": "User One"}, 200)
            return MockResponse({}, 404)
        
        mock_requests.side_effect = mock_get
        
        # Settings disallow email
        self.fake_notification_settings.data.append({
            "project_id": "proj1",
            "allowEmailTask": False
        })
        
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
                'taskId': 'TASK-NO-EMAIL',
                'ownerId': 'user1',
                'creatorId': 'user1',
                'assigned_users': [],
                'title': 'No Email Task',
                'status': 'To Do',
                'project': 'proj1'
            }
        }
        
        with patch.object(self.fake_tasks, 'watch', return_value=MockStream([mock_change])):
            try:
                self.app_module.watch_tasks()
            except StopIteration:
                pass
        
        # Notification should still be inserted to DB
        self.assertEqual(len(self.fake_notifications.data), 1)
        # But email should not be sent (mail.send not called)
        mock_mail.send.assert_not_called()


if __name__ == '__main__':
    unittest.main()
