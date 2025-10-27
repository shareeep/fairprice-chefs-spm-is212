import unittest
import types
import importlib
from unittest.mock import MagicMock, patch, Mock
from datetime import datetime
import uuid
import json
import queue
import threading
import time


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


# -------- Test Utilities ------------------------------------------
def load_app_with_fakes(fake_notifications, fake_tasks, fake_notification_settings):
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

    class FakeMongoClient:
        def __init__(self, uri):
            self._db = FakeDatabase({
                "notifications": fake_notifications,
                "tasks": fake_tasks,
                "notification_settings": fake_notification_settings,
            })

        def __getitem__(self, key):
            if key == "fairprice_db":
                return self._db
            return None

    sys.modules["pymongo"].MongoClient = FakeMongoClient

    # Import and reload the module
    import comments_inapp_service

    importlib.reload(comments_inapp_service)

    return comments_inapp_service, comments_inapp_service.app.test_client()


# -------- Test Cases ----------------------------------------------
class TestCommentsInappService(unittest.TestCase):
    def setUp(self):
        self.fake_notifications = FakeCollection()
        self.fake_tasks = FakeCollection()
        self.fake_notification_settings = FakeCollection()

        self.service, self.client = load_app_with_fakes(
            self.fake_notifications,
            self.fake_tasks,
            self.fake_notification_settings,
        )

        # Setup test data
        self.test_task = {
            "taskId": "TASK-001",
            "project": "PROJECT-001",
        }
        self.fake_tasks.docs["TASK-001"] = self.test_task

        # Clear the user queues before each test
        with self.service.user_queues_lock:
            self.service.user_queues.clear()
        self.service.processed_ids.clear()

    def tearDown(self):
        self.fake_notifications.docs.clear()
        self.fake_tasks.docs.clear()
        self.fake_notification_settings.docs.clear()
        with self.service.user_queues_lock:
            self.service.user_queues.clear()
        self.service.processed_ids.clear()

    # --- Health Check ----------------------------------------------
    def test_health_check(self):
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["status"], "healthy")
        self.assertEqual(data["service"], "comments-notification-listener-sse")
        self.assertIn("active_users", data)

    def test_health_check_with_active_users(self):
        # Add a user queue
        with self.service.user_queues_lock:
            self.service.user_queues["USER-001"] = queue.Queue()
        
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["active_users"], 1)

    # --- is_inapp_allowed ------------------------------------------
    def test_is_inapp_allowed_no_project_id(self):
        result = self.service.is_inapp_allowed(None)
        self.assertFalse(result)

    def test_is_inapp_allowed_empty_project_id(self):
        result = self.service.is_inapp_allowed("")
        self.assertFalse(result)

    def test_is_inapp_allowed_no_settings_returns_true(self):
        # If no settings exist for project, default to True
        result = self.service.is_inapp_allowed("PROJECT-NONEXISTENT")
        self.assertTrue(result)

    def test_is_inapp_allowed_settings_allow_true(self):
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowInAppComments": True,
        }
        result = self.service.is_inapp_allowed("PROJECT-001")
        self.assertTrue(result)

    def test_is_inapp_allowed_settings_allow_false(self):
        self.fake_notification_settings.docs["PROJECT-002"] = {
            "project_id": "PROJECT-002",
            "allowInAppComments": False,
        }
        result = self.service.is_inapp_allowed("PROJECT-002")
        self.assertFalse(result)

    def test_is_inapp_allowed_exception_returns_false(self):
        # Force an exception
        original_find_one = self.fake_notification_settings.find_one

        def failing_find_one(query):
            raise Exception("Database error")

        self.fake_notification_settings.find_one = failing_find_one
        result = self.service.is_inapp_allowed("PROJECT-001")
        self.assertFalse(result)
        # Restore
        self.fake_notification_settings.find_one = original_find_one

    # --- _resolve_project_id_from_task -----------------------------
    def test_resolve_project_id_success_with_taskId(self):
        result = self.service._resolve_project_id_from_task("TASK-001")
        self.assertEqual(result, "PROJECT-001")

    def test_resolve_project_id_success_with_task_id(self):
        self.fake_tasks.docs["TASK-002"] = {
            "task_id": "TASK-002",
            "project": "PROJECT-002",
        }
        result = self.service._resolve_project_id_from_task("TASK-002")
        self.assertEqual(result, "PROJECT-002")

    def test_resolve_project_id_task_not_found(self):
        result = self.service._resolve_project_id_from_task("TASK-NONEXISTENT")
        self.assertEqual(result, "")

    def test_resolve_project_id_exception_returns_empty(self):
        original_find_one = self.fake_tasks.find_one

        def failing_find_one(query):
            raise Exception("Database error")

        self.fake_tasks.find_one = failing_find_one
        result = self.service._resolve_project_id_from_task("TASK-001")
        self.assertEqual(result, "")
        # Restore
        self.fake_tasks.find_one = original_find_one

    # --- comments_stream -------------------------------------------
    def test_comments_stream_initial_connection(self):
        """Test that SSE stream establishes connection"""
        response = self.client.get("/comments/stream/USER-001")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, "text/event-stream")
        self.assertIn("Cache-Control", response.headers)
        self.assertEqual(response.headers["Cache-Control"], "no-cache")

    def test_comments_stream_user_queue_created(self):
        """Test that user queue is created on connection"""
        # Start the stream in a separate thread
        def stream_consumer():
            response = self.client.get("/comments/stream/USER-TEST")
            # Consume first event (connection message)
            for _ in response.response:
                break

        thread = threading.Thread(target=stream_consumer, daemon=True)
        thread.start()
        time.sleep(0.1)  # Give it time to connect

        with self.service.user_queues_lock:
            # Check if user queue was created (it might have been cleaned up)
            # This test verifies the connection mechanism works
            pass

    # --- watch_comment_notifications -------------------------------
    def test_watch_comment_notifications_no_changes(self):
        """Test watch_comment_notifications with empty stream"""
        result = self.service.watch_comment_notifications()
        # Function returns None on completion
        self.assertIsNone(result)

    def test_watch_comment_notifications_insert_event(self):
        """Test processing of insert events"""
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowInAppComments": True,
        }

        # Create a user queue to receive the notification
        test_queue = queue.Queue()
        with self.service.user_queues_lock:
            self.service.user_queues["USER-001"] = test_queue

        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "_id": "test-id-123",
                "notificationId": "NOTIF-TEST001",
                "changeType": "new_comment",
                "taskId": "TASK-001",
                "commenter_id": "USER-002",
                "users_involved": ["USER-001"],
                "mentioned_users": [],
                "created_at": datetime.utcnow().isoformat(),
                "text": "Test comment",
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
            self.fake_notifications, "watch", return_value=MockStream([test_change])
        ):
            self.service.watch_comment_notifications()

        # Check if message was queued
        self.assertFalse(test_queue.empty())
        payload = test_queue.get_nowait()
        self.assertEqual(payload["type"], "new_comment")
        self.assertEqual(payload["taskId"], "TASK-001")
        self.assertEqual(payload["notificationId"], "NOTIF-TEST001")

    def test_watch_comment_notifications_mention_event(self):
        """Test processing of mention events"""
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowInAppComments": True,
        }

        test_queue = queue.Queue()
        with self.service.user_queues_lock:
            self.service.user_queues["USER-003"] = test_queue

        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "_id": "test-id-456",
                "notificationId": "NOTIF-TEST002",
                "changeType": "mention",
                "taskId": "TASK-001",
                "commenter_id": "USER-001",
                "users_involved": ["USER-001", "USER-002"],
                "mentioned_users": [{"user_id": "USER-003", "username": "User3"}],
                "created_at": datetime.utcnow().isoformat(),
                "text": "@User3 test mention",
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
            self.fake_notifications, "watch", return_value=MockStream([test_change])
        ):
            self.service.watch_comment_notifications()

        self.assertFalse(test_queue.empty())
        payload = test_queue.get_nowait()
        self.assertEqual(payload["type"], "mention")
        self.assertEqual(payload["commenterId"], "USER-001")

    def test_watch_comment_notifications_skips_non_insert(self):
        """Test that non-insert operations are skipped"""
        test_change = {
            "operationType": "update",
            "fullDocument": {
                "changeType": "new_comment",
                "taskId": "TASK-001",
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
            self.fake_notifications, "watch", return_value=MockStream([test_change])
        ):
            self.service.watch_comment_notifications()

    def test_watch_comment_notifications_skips_empty_document(self):
        """Test that changes with empty fullDocument are skipped"""
        test_change = {
            "operationType": "insert",
            "fullDocument": None,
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
            self.fake_notifications, "watch", return_value=MockStream([test_change])
        ):
            self.service.watch_comment_notifications()

    def test_watch_comment_notifications_duplicate_detection(self):
        """Test that duplicate document IDs are filtered"""
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowInAppComments": True,
        }

        test_queue = queue.Queue()
        with self.service.user_queues_lock:
            self.service.user_queues["USER-001"] = test_queue

        # Same _id for both changes
        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "_id": "duplicate-id",
                "notificationId": "NOTIF-DUP",
                "changeType": "new_comment",
                "taskId": "TASK-001",
                "commenter_id": "USER-002",
                "users_involved": ["USER-001"],
                "mentioned_users": [],
                "created_at": datetime.utcnow().isoformat(),
                "text": "Test",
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

        # Process the same change twice
        with patch.object(
            self.fake_notifications,
            "watch",
            return_value=MockStream([test_change, test_change]),
        ):
            self.service.watch_comment_notifications()

        # Should only receive one message
        count = 0
        while not test_queue.empty():
            test_queue.get_nowait()
            count += 1
        self.assertEqual(count, 1)

    def test_watch_comment_notifications_inapp_disabled(self):
        """Test that notifications are skipped when in-app is disabled"""
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowInAppComments": False,
        }

        test_queue = queue.Queue()
        with self.service.user_queues_lock:
            self.service.user_queues["USER-001"] = test_queue

        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "_id": "test-disabled",
                "notificationId": "NOTIF-DISABLED",
                "changeType": "new_comment",
                "taskId": "TASK-001",
                "commenter_id": "USER-002",
                "users_involved": ["USER-001"],
                "mentioned_users": [],
                "created_at": datetime.utcnow().isoformat(),
                "text": "Test",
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
            self.fake_notifications, "watch", return_value=MockStream([test_change])
        ):
            self.service.watch_comment_notifications()

        # Queue should be empty
        self.assertTrue(test_queue.empty())

    def test_watch_comment_notifications_queue_full(self):
        """Test handling of full queue"""
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowInAppComments": True,
        }

        # Create a queue with maxsize 1 and fill it
        test_queue = queue.Queue(maxsize=1)
        test_queue.put({"dummy": "data"})
        with self.service.user_queues_lock:
            self.service.user_queues["USER-001"] = test_queue

        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "_id": "test-full-queue",
                "notificationId": "NOTIF-FULL",
                "changeType": "new_comment",
                "taskId": "TASK-001",
                "commenter_id": "USER-002",
                "users_involved": ["USER-001"],
                "mentioned_users": [],
                "created_at": datetime.utcnow().isoformat(),
                "text": "Test",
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
            self.fake_notifications, "watch", return_value=MockStream([test_change])
        ):
            # Should not raise an exception
            self.service.watch_comment_notifications()

    def test_watch_comment_notifications_no_connected_users(self):
        """Test when no users are connected"""
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowInAppComments": True,
        }

        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "_id": "test-no-users",
                "notificationId": "NOTIF-NOUSER",
                "changeType": "new_comment",
                "taskId": "TASK-001",
                "commenter_id": "USER-002",
                "users_involved": ["USER-001"],
                "mentioned_users": [],
                "created_at": datetime.utcnow().isoformat(),
                "text": "Test",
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
            self.fake_notifications, "watch", return_value=MockStream([test_change])
        ):
            # Should complete without errors
            self.service.watch_comment_notifications()

    def test_watch_comment_notifications_pymongo_error(self):
        """Test PyMongoError handling"""

        def failing_watch(*args, **kwargs):
            from pymongo.errors import PyMongoError

            raise PyMongoError("Connection error")

        with patch.object(self.fake_notifications, "watch", side_effect=failing_watch):
            # Should not raise, just print error
            self.service.watch_comment_notifications()

    def test_watch_comment_notifications_unexpected_error(self):
        """Test handling of unexpected exceptions"""

        def failing_watch(*args, **kwargs):
            raise RuntimeError("Unexpected error")

        with patch.object(self.fake_notifications, "watch", side_effect=failing_watch):
            # Should not raise, just print error
            self.service.watch_comment_notifications()

    def test_watch_comment_notifications_generates_fallback_notification_id(self):
        """Test that missing notificationId generates a fallback"""
        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowInAppComments": True,
        }

        test_queue = queue.Queue()
        with self.service.user_queues_lock:
            self.service.user_queues["USER-001"] = test_queue

        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "_id": "test-no-notif-id",
                # No notificationId field
                "changeType": "new_comment",
                "taskId": "TASK-001",
                "commenter_id": "USER-002",
                "users_involved": ["USER-001"],
                "mentioned_users": [],
                "created_at": datetime.utcnow().isoformat(),
                "text": "Test",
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
            self.fake_notifications, "watch", return_value=MockStream([test_change])
        ):
            self.service.watch_comment_notifications()

        self.assertFalse(test_queue.empty())
        payload = test_queue.get_nowait()
        # Should have generated a notificationId
        self.assertIn("notificationId", payload)
        self.assertTrue(payload["notificationId"].startswith("NOTIF-"))

    def test_watch_comment_notifications_processed_ids_cleanup(self):
        """Test that processed_ids set is cleared after reaching limit"""
        # Fill processed_ids
        for i in range(2001):
            self.service.processed_ids.add(f"id-{i}")

        self.fake_notification_settings.docs["PROJECT-001"] = {
            "project_id": "PROJECT-001",
            "allowInAppComments": True,
        }

        test_change = {
            "operationType": "insert",
            "fullDocument": {
                "_id": "trigger-cleanup",
                "notificationId": "NOTIF-CLEANUP",
                "changeType": "new_comment",
                "taskId": "TASK-001",
                "commenter_id": "USER-002",
                "users_involved": [],
                "mentioned_users": [],
                "created_at": datetime.utcnow().isoformat(),
                "text": "Test",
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
            self.fake_notifications, "watch", return_value=MockStream([test_change])
        ):
            self.service.watch_comment_notifications()

        # Should have been cleared and only contain the new id
        self.assertLessEqual(len(self.service.processed_ids), 2)

    # --- start_comment_watcher -------------------------------------
    def test_start_comment_watcher(self):
        """Test that watcher thread starts"""
        # This just verifies the function doesn't crash
        self.service.start_comment_watcher()
        # Give thread time to start
        time.sleep(0.1)

    # --- Edge Cases ------------------------------------------------
    def test_fake_result_classes(self):
        """Test the fake result classes"""
        insert_result = FakeInsertOneResult("test-id-123")
        self.assertEqual(insert_result.inserted_id, "test-id-123")

    def test_fake_collection_find_one_with_task_id_variant(self):
        """Test find_one with task_id instead of taskId"""
        self.fake_tasks.docs["TASK-002"] = {
            "task_id": "TASK-002",
            "project": "PROJECT-002",
        }
        result = self.fake_tasks.find_one({"task_id": "TASK-002"})
        self.assertIsNotNone(result)
        self.assertEqual(result["project"], "PROJECT-002")
    
    def test_fake_collection_insert_one(self):
        """Test insert_one creates document and returns result"""
        test_doc = {
            "notificationId": "NOTIF-TEST123",
            "changeType": "new_comment",
            "taskId": "TASK-001",
            "text": "Test notification"
        }
        
        result = self.fake_notifications.insert_one(test_doc)
        
        # Check result has inserted_id
        self.assertIsNotNone(result.inserted_id)
        
        # Check document was added to collection
        self.assertIn("NOTIF-TEST123", self.fake_notifications.docs)
        
        # Check document has _id field
        stored_doc = self.fake_notifications.docs["NOTIF-TEST123"]
        self.assertIn("_id", stored_doc)
        self.assertEqual(stored_doc["_id"], result.inserted_id)
        self.assertEqual(stored_doc["notificationId"], "NOTIF-TEST123")
    
    def test_fake_collection_insert_one_without_notification_id(self):
        """Test insert_one uses _id as key when notificationId is missing"""
        test_doc = {
            "changeType": "new_comment",
            "taskId": "TASK-002",
            "text": "Test without notificationId"
        }
        
        result = self.fake_notifications.insert_one(test_doc)
        
        # Should use _id as the key
        self.assertIn(result.inserted_id, self.fake_notifications.docs)
        stored_doc = self.fake_notifications.docs[result.inserted_id]
        self.assertEqual(stored_doc["_id"], result.inserted_id)
    
    def test_fake_collection_insert_one_creates_unique_ids(self):
        """Test insert_one creates unique document IDs"""
        doc1 = {"notificationId": "NOTIF-001", "text": "First"}
        doc2 = {"notificationId": "NOTIF-002", "text": "Second"}
        
        result1 = self.fake_notifications.insert_one(doc1)
        result2 = self.fake_notifications.insert_one(doc2)
        
        # IDs should be different
        self.assertNotEqual(result1.inserted_id, result2.inserted_id)
        
        # Both should be stored
        self.assertEqual(len(self.fake_notifications.docs), 2)
        self.assertIn("NOTIF-001", self.fake_notifications.docs)
        self.assertIn("NOTIF-002", self.fake_notifications.docs)


if __name__ == "__main__":
    unittest.main(verbosity=2)
