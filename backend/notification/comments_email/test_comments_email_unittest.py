import unittest
import types
import importlib
from unittest.mock import MagicMock, patch, Mock
from datetime import datetime
import uuid


# -------- Fake MongoDB Collection ---------------------------------
class FakeInsertOneResult:
    def __init__(self, inserted_id=None):
        self.inserted_id = inserted_id


class FakeCollection:
    def __init__(self):
        self.docs = {}

    def insert_one(self, doc):
        doc_id = str(uuid.uuid4())
        doc["_id"] = doc_id
        # Store by notification_id if present, otherwise by _id
        key = doc.get("notificationId", doc_id)
        self.docs[key] = dict(doc)
        return FakeInsertOneResult(doc_id)

    def find_one(self, query):
        """Support finding by taskId, task_id, and project_id"""
        if "taskId" in query:
            for doc in self.docs.values():
                if doc.get("taskId") == query["taskId"]:
                    return doc
        if "task_id" in query:
            for doc in self.docs.values():
                if doc.get("task_id") == query["task_id"]:
                    return doc
        if "project_id" in query:
            for doc in self.docs.values():
                if doc.get("project_id") == query["project_id"]:
                    return doc
        return None

    def watch(self, pipeline=None, full_document=None):
        """Mock MongoDB change stream"""
        return self

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def __iter__(self):
        return iter([])


# -------- Fake Flask-Mail -----------------------------------------
class FakeMessage:
    def __init__(self, subject=None, recipients=None, html=None):
        self.subject = subject
        self.recipients = recipients
        self.html = html


class FakeMail:
    def __init__(self, app=None):
        self.sent_messages = []

    def send(self, message):
        self.sent_messages.append(message)


# -------- Test Utilities ------------------------------------------
def load_app_with_fakes(fake_tasks, fake_comments, fake_users, fake_notifications, fake_notification_settings):
    import sys

    # Stub pymongo
    sys.modules["pymongo"] = types.ModuleType("pymongo")
    sys.modules["pymongo.errors"] = types.ModuleType("pymongo.errors")
    sys.modules["pymongo.errors"].PyMongoError = Exception

    # Create fake MongoClient and Database
    class FakeDatabase:
        def __init__(self, collections):
            self.collections = collections

        def __getitem__(self, key):
            return self.collections[key]

        def command(self, *args, **kwargs):
            """Mock the command method for changeStreamPreAndPostImages"""
            return {"ok": 1}

    class FakeMongoClient:
        def __init__(self, uri):
            self._db = FakeDatabase({
                "tasks": fake_tasks,
                "comments": fake_comments,
                "users": fake_users,
                "notifications": fake_notifications,
                "notification_settings": fake_notification_settings,
            })

        def __getitem__(self, key):
            if key == "fairprice_db":
                return self._db
            return None

    sys.modules["pymongo"].MongoClient = FakeMongoClient

    # Stub flask_mail
    sys.modules["flask_mail"] = types.ModuleType("flask_mail")
    sys.modules["flask_mail"].Mail = FakeMail
    sys.modules["flask_mail"].Message = FakeMessage

    # Import and reload the module
    import comments_email_service

    importlib.reload(comments_email_service)

    return comments_email_service, comments_email_service.app.test_client()


# -------- Test Cases ----------------------------------------------
class TestCommentsEmailService(unittest.TestCase):
    def setUp(self):
        self.fake_tasks = FakeCollection()
        self.fake_comments = FakeCollection()
        self.fake_users = FakeCollection()
        self.fake_notifications = FakeCollection()
        self.fake_notification_settings = FakeCollection()

        self.service, self.client = load_app_with_fakes(
            self.fake_tasks,
            self.fake_comments,
            self.fake_users,
            self.fake_notifications,
            self.fake_notification_settings,
        )

        # Setup test data
        self.test_task = {
            "taskId": "TASK-001",
            "ownerId": "USER-001",
            "creatorId": "USER-002",
            "assigned_users": ["USER-003"],
            "project": "PROJECT-001",
        }
        self.fake_tasks.docs["TASK-001"] = self.test_task

    def tearDown(self):
        self.fake_tasks.docs.clear()
        self.fake_comments.docs.clear()
        self.fake_users.docs.clear()
        self.fake_notifications.docs.clear()
        self.fake_notification_settings.docs.clear()

    # --- Health Check ----------------------------------------------
    def test_health_check(self):
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["status"], "healthy")
        self.assertEqual(data["service"], "notification-test-service")

    # --- send_email_notification -----------------------------------
    @patch("comments_email_service.mail")
    def test_send_email_notification_success(self, mock_mail):
        result = self.service.send_email_notification(
            email="test@example.com",
            username="Test User",
            subject="Test Subject",
            html_content="<p>Test</p>",
            notification_type="test",
        )
        self.assertTrue(result)

    @patch("comments_email_service.mail")
    def test_send_email_notification_failure(self, mock_mail):
        mock_mail.send.side_effect = Exception("SMTP Error")
        result = self.service.send_email_notification(
            email="test@example.com",
            username="Test User",
            subject="Test Subject",
            html_content="<p>Test</p>",
            notification_type="test",
        )
        self.assertFalse(result)

    # --- insert_comment_notification -------------------------------
    def test_insert_comment_notification_success(self):
        result = self.service.insert_comment_notification(
            task_id="TASK-001",
            change_type="new_comment",
            comment_id="COMMENT-001",
            commenter_id="USER-001",
            mentioned_users_arr=[],
            users_involved_arr=["USER-001", "USER-002"],
            created_at_iso=datetime.utcnow().isoformat(),
            comment_text="Test comment",
        )
        self.assertIsNotNone(result)
        # Verify the notification was inserted
        self.assertGreater(len(self.fake_notifications.docs), 0)

    def test_insert_comment_notification_with_mentions(self):
        mentioned_users = [{"user_id": "USER-003", "username": "User3"}]
        result = self.service.insert_comment_notification(
            task_id="TASK-001",
            change_type="mention",
            comment_id="COMMENT-002",
            commenter_id="USER-001",
            mentioned_users_arr=mentioned_users,
            users_involved_arr=["USER-001"],
            created_at_iso=datetime.utcnow().isoformat(),
            comment_text="@User3 test",
        )
        self.assertIsNotNone(result)
        # Find the notification
        notif = None
        for doc in self.fake_notifications.docs.values():
            if doc.get("comment_id") == "COMMENT-002":
                notif = doc
                break
        self.assertIsNotNone(notif)
        self.assertEqual(notif["changeType"], "mention")
        self.assertEqual(len(notif["mentioned_users"]), 1)

    def test_insert_comment_notification_exception(self):
        # Force an exception by making insert_one fail
        original_insert = self.fake_notifications.insert_one

        def failing_insert(doc):
            raise Exception("Database error")

        self.fake_notifications.insert_one = failing_insert
        result = self.service.insert_comment_notification(
            task_id="TASK-001",
            change_type="new_comment",
            comment_id="COMMENT-003",
            commenter_id="USER-001",
            mentioned_users_arr=[],
            users_involved_arr=["USER-001"],
            created_at_iso=datetime.utcnow().isoformat(),
            comment_text="Test",
        )
        self.assertIsNone(result)
        # Restore original function
        self.fake_notifications.insert_one = original_insert

    def test_insert_comment_notification_generates_notification_id(self):
        result = self.service.insert_comment_notification(
            task_id="TASK-001",
            change_type="new_comment",
            comment_id="COMMENT-004",
            commenter_id="USER-001",
            mentioned_users_arr=[],
            users_involved_arr=["USER-001"],
            created_at_iso=datetime.utcnow().isoformat(),
            comment_text="Test",
        )
        self.assertIsNotNone(result)
        # Find the notification and verify notificationId format
        notif = None
        for doc in self.fake_notifications.docs.values():
            if doc.get("comment_id") == "COMMENT-004":
                notif = doc
                break
        self.assertIsNotNone(notif)
        self.assertIn("notificationId", notif)
        self.assertTrue(notif["notificationId"].startswith("NOTIF-"))

    def test_insert_comment_notification_sets_is_read_false(self):
        result = self.service.insert_comment_notification(
            task_id="TASK-001",
            change_type="new_comment",
            comment_id="COMMENT-005",
            commenter_id="USER-001",
            mentioned_users_arr=[],
            users_involved_arr=["USER-001"],
            created_at_iso=datetime.utcnow().isoformat(),
            comment_text="Test",
        )
        self.assertIsNotNone(result)
        notif = None
        for doc in self.fake_notifications.docs.values():
            if doc.get("comment_id") == "COMMENT-005":
                notif = doc
                break
        self.assertIsNotNone(notif)
        self.assertEqual(notif["isRead"], False)

    # --- is_email_allowed ------------------------------------------
    def test_is_email_allowed_no_project_id(self):
        result = self.service.is_email_allowed(None)
        self.assertFalse(result)

    def test_is_email_allowed_empty_project_id(self):
        result = self.service.is_email_allowed("")
        self.assertFalse(result)

    def test_is_email_allowed_no_settings_returns_true(self):
        # If no settings exist for project, default to True
        result = self.service.is_email_allowed("PROJECT-NONEXISTENT")
        self.assertTrue(result)

    def test_is_email_allowed_settings_allow_true(self):
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowEmailComments": True,
        }
        result = self.service.is_email_allowed("PROJECT-001")
        self.assertTrue(result)

    def test_is_email_allowed_settings_allow_false(self):
        self.fake_notification_settings.docs["PROJECT-002"] = {
            "project_id": "PROJECT-002",
            "allowEmailComments": False,
        }
        result = self.service.is_email_allowed("PROJECT-002")
        self.assertFalse(result)

    def test_is_email_allowed_exception_returns_false(self):
        # Force an exception
        original_find_one = self.fake_notification_settings.find_one

        def failing_find_one(query):
            raise Exception("Database error")

        self.fake_notification_settings.find_one = failing_find_one
        result = self.service.is_email_allowed("PROJECT-001")
        self.assertFalse(result)
        # Restore
        self.fake_notification_settings.find_one = original_find_one

    # --- watch_comments --------------------------------------------
    def test_watch_comments_no_changes(self):
        # When stream is empty, watch_comments should return True
        result = self.service.watch_comments()
        self.assertTrue(result)

    def test_watch_comments_task_not_found(self):
        # Setup a comment change with non-existent task
        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "comment_id": "COMMENT-001",
                "task_id": "TASK-NONEXISTENT",
                "user_id": "USER-001",
                "username": "User1",
                "text": "Test comment",
                "mentioned_users": [],
                "created_at": datetime.utcnow().isoformat(),
            },
        }

        # Mock the change stream to return our test change
        class MockStream:
            def __init__(self, changes):
                self.changes = changes

            def __enter__(self):
                return self

            def __exit__(self, *args):
                pass

            def __iter__(self):
                return iter(self.changes)

        with patch.object(
            self.fake_comments, "watch", return_value=MockStream([test_change])
        ):
            result = self.service.watch_comments()
            self.assertTrue(result)

    @patch("comments_email_service.requests.get")
    @patch("comments_email_service.send_email_notification")
    def test_watch_comments_with_valid_task(self, mock_send_email, mock_requests_get):
        # Mock user service response
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "email": "user1@example.com",
            "username": "User1",
        }
        mock_requests_get.return_value = mock_response

        # Setup notification settings to allow emails
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowEmailComments": True,
        }

        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "comment_id": "COMMENT-001",
                "task_id": "TASK-001",
                "user_id": "USER-001",
                "username": "User1",
                "text": "Test comment",
                "mentioned_users": [],
                "created_at": datetime.utcnow().isoformat(),
            },
        }

        class MockStream:
            def __init__(self, changes):
                self.changes = changes

            def __enter__(self):
                return self

            def __exit__(self, *args):
                pass

            def __iter__(self):
                return iter(self.changes)

        with patch.object(
            self.fake_comments, "watch", return_value=MockStream([test_change])
        ):
            result = self.service.watch_comments()
            self.assertTrue(result)

    def test_watch_comments_pymongo_error(self):
        # Force PyMongoError
        def failing_watch(*args, **kwargs):
            from pymongo.errors import PyMongoError

            raise PyMongoError("Connection error")

        with patch.object(self.fake_comments, "watch", side_effect=failing_watch):
            result = self.service.watch_comments()
            self.assertFalse(result)

    # --- send_test_email -------------------------------------------
    @patch("comments_email_service.send_email_notification")
    def test_send_test_email_success(self, mock_send_email):
        mock_send_email.return_value = True
        r = self.client.get("/send_test_email")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["status"], "success")

    @patch("comments_email_service.send_email_notification")
    def test_send_test_email_failure(self, mock_send_email):
        mock_send_email.side_effect = Exception("SMTP Error")
        r = self.client.get("/send_test_email")
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertEqual(data["status"], "error")
        self.assertIn("Failed to send email", data["message"])

    # --- Edge Cases ------------------------------------------------
    def test_fake_collection_find_one_with_task_id_variant(self):
        """Test find_one with task_id instead of taskId"""
        self.fake_tasks.docs["TASK-002"] = {
            "task_id": "TASK-002",
            "ownerId": "USER-001",
        }
        result = self.fake_tasks.find_one({"task_id": "TASK-002"})
        self.assertIsNotNone(result)
        self.assertEqual(result["task_id"], "TASK-002")

    def test_insert_comment_notification_empty_arrays(self):
        """Test with None values that should be converted to empty arrays"""
        result = self.service.insert_comment_notification(
            task_id="TASK-001",
            change_type="new_comment",
            comment_id="COMMENT-006",
            commenter_id="USER-001",
            mentioned_users_arr=None,
            users_involved_arr=None,
            created_at_iso=None,
            comment_text=None,
        )
        self.assertIsNotNone(result)
        notif = None
        for doc in self.fake_notifications.docs.values():
            if doc.get("comment_id") == "COMMENT-006":
                notif = doc
                break
        self.assertIsNotNone(notif)
        self.assertEqual(notif["mentioned_users"], [])
        self.assertEqual(notif["users_involved"], [])
        self.assertEqual(notif["text"], "")

    def test_watch_comments_empty_full_document(self):
        """Test watch_comments with missing fullDocument"""
        test_change = {"operationType": "insert", "fullDocument": None}

        class MockStream:
            def __init__(self, changes):
                self.changes = changes

            def __enter__(self):
                return self

            def __exit__(self, *args):
                pass

            def __iter__(self):
                return iter(self.changes)

        with patch.object(
            self.fake_comments, "watch", return_value=MockStream([test_change])
        ):
            result = self.service.watch_comments()
            self.assertTrue(result)

    @patch("comments_email_service.requests.get")
    def test_watch_comments_user_fetch_failure(self, mock_requests_get):
        """Test watch_comments when user service request fails"""
        mock_requests_get.side_effect = Exception("Connection error")

        # Setup notification settings
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowEmailComments": True,
        }

        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "comment_id": "COMMENT-007",
                "task_id": "TASK-001",
                "user_id": "USER-001",
                "username": "User1",
                "text": "Test",
                "mentioned_users": [],
                "created_at": datetime.utcnow().isoformat(),
            },
        }

        class MockStream:
            def __init__(self, changes):
                self.changes = changes

            def __enter__(self):
                return self

            def __exit__(self, *args):
                pass

            def __iter__(self):
                return iter(self.changes)

        with patch.object(
            self.fake_comments, "watch", return_value=MockStream([test_change])
        ):
            result = self.service.watch_comments()
            self.assertTrue(result)

    @patch("comments_email_service.requests.get")
    @patch("comments_email_service.send_email_notification")
    def test_watch_comments_with_mentions(self, mock_send_email, mock_requests_get):
        """Test watch_comments with mentioned users"""
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "email": "user@example.com",
            "username": "User",
        }
        mock_requests_get.return_value = mock_response

        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowEmailComments": True,
        }

        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "comment_id": "COMMENT-008",
                "task_id": "TASK-001",
                "user_id": "USER-001",
                "username": "User1",
                "text": "@User3 test",
                "mentioned_users": [{"user_id": "USER-003", "username": "User3"}],
                "created_at": datetime.utcnow().isoformat(),
            },
        }

        class MockStream:
            def __init__(self, changes):
                self.changes = changes

            def __enter__(self):
                return self

            def __exit__(self, *args):
                pass

            def __iter__(self):
                return iter(self.changes)

        with patch.object(
            self.fake_comments, "watch", return_value=MockStream([test_change])
        ):
            result = self.service.watch_comments()
            self.assertTrue(result)

    def test_fake_result_classes(self):
        """Test the fake result classes"""
        insert_result = FakeInsertOneResult("test-id-123")
        self.assertEqual(insert_result.inserted_id, "test-id-123")

    def test_fake_message_class(self):
        """Test FakeMessage class"""
        msg = FakeMessage(
            subject="Test", recipients=["test@example.com"], html="<p>Test</p>"
        )
        self.assertEqual(msg.subject, "Test")
        self.assertEqual(msg.recipients, ["test@example.com"])
        self.assertEqual(msg.html, "<p>Test</p>")

    def test_fake_mail_class(self):
        """Test FakeMail class"""
        mail = FakeMail()
        msg = FakeMessage(subject="Test", recipients=["test@example.com"], html="Test")
        mail.send(msg)
        self.assertEqual(len(mail.sent_messages), 1)
        self.assertEqual(mail.sent_messages[0].subject, "Test")


if __name__ == "__main__":
    unittest.main(verbosity=2)
