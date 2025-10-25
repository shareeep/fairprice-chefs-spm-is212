import unittest
import types
import importlib
from unittest.mock import MagicMock, patch, Mock
from datetime import datetime
import uuid


# -------- Fake MongoDB Collection ---------------------------------
class FakeUpdateResult:
    def __init__(self, matched_count=0):
        self.matched_count = matched_count


class FakeCollection:
    def __init__(self):
        self.docs = {}

    def find(self, query=None, projection=None):
        """Find documents matching the query"""
        results = []
        
        if not query:
            results = list(self.docs.values())
        else:
            # Handle $or queries
            if "$or" in query:
                or_clauses = query["$or"]
                is_read = query.get("isRead")
                
                for doc in self.docs.values():
                    # Check if document matches any OR clause
                    match = False
                    for clause in or_clauses:
                        if "users" in clause:
                            if clause["users"].get("$in"):
                                doc_users = doc.get("users", [])
                                if any(user in clause["users"]["$in"] for user in doc_users):
                                    match = True
                                    break
                        if "users_involved" in clause:
                            if clause["users_involved"].get("$in"):
                                doc_users = doc.get("users_involved", [])
                                if any(user in clause["users_involved"]["$in"] for user in doc_users):
                                    match = True
                                    break
                        if "mentioned_users" in clause:
                            if clause["mentioned_users"].get("$in"):
                                doc_mentioned = doc.get("mentioned_users", [])
                                if any(user in clause["mentioned_users"]["$in"] for user in doc_mentioned):
                                    match = True
                                    break
                    
                    # Check isRead filter
                    if match and is_read is not None:
                        if doc.get("isRead") == is_read:
                            results.append(doc)
                    elif match:
                        results.append(doc)
        
        # Handle projection
        if projection and projection.get("_id") == 0:
            results = [{k: v for k, v in doc.items() if k != "_id"} for doc in results]
        
        return FakeCursor(results)

    def update_one(self, query, update):
        notif_id = query.get("notificationId")
        if notif_id and notif_id in self.docs:
            if "$set" in update:
                self.docs[notif_id].update(update["$set"])
            return FakeUpdateResult(matched_count=1)
        return FakeUpdateResult(matched_count=0)


class FakeCursor:
    def __init__(self, results):
        self.results = results

    def sort(self, field, order):
        # Simple sort implementation
        return self

    def __iter__(self):
        return iter(self.results)

    def __list__(self):
        return self.results


# -------- Test Utilities ------------------------------------------
def load_app_with_fake(fake_notifications):
    import sys

    # Stub pymongo
    sys.modules["pymongo"] = types.ModuleType("pymongo")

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
            })

        def __getitem__(self, key):
            if key == "fairprice_db":
                return self._db
            return None

    sys.modules["pymongo"].MongoClient = FakeMongoClient

    # Import and reload the module
    import notification_center

    importlib.reload(notification_center)

    return notification_center, notification_center.app.test_client()


# -------- Test Cases ----------------------------------------------
class TestNotificationCenter(unittest.TestCase):
    def setUp(self):
        self.fake_notifications = FakeCollection()
        self.service, self.client = load_app_with_fake(self.fake_notifications)

        # Setup test notifications
        self.test_notifications = {
            "NOTIF-001": {
                "notificationId": "NOTIF-001",
                "changeType": "new_task",
                "taskId": "TASK-001",
                "users": ["USER-001"],
                "users_involved": [],
                "mentioned_users": [],
                "isRead": False,
                "createdAt": "2025-10-24T10:00:00",
            },
            "NOTIF-002": {
                "notificationId": "NOTIF-002",
                "changeType": "status_change",
                "taskId": "TASK-002",
                "users": ["USER-001"],
                "users_involved": [],
                "mentioned_users": [],
                "isRead": False,
                "createdAt": "2025-10-24T11:00:00",
            },
            "NOTIF-003": {
                "notificationId": "NOTIF-003",
                "changeType": "new_comment",
                "taskId": "TASK-001",
                "users": [],
                "users_involved": ["USER-001"],
                "mentioned_users": [],
                "isRead": False,
                "createdAt": "2025-10-24T12:00:00",
            },
            "NOTIF-004": {
                "notificationId": "NOTIF-004",
                "changeType": "mention",
                "taskId": "TASK-001",
                "users": [],
                "users_involved": [],
                "mentioned_users": ["USER-001"],
                "isRead": False,
                "createdAt": "2025-10-24T13:00:00",
            },
            "NOTIF-005": {
                "notificationId": "NOTIF-005",
                "changeType": "new_task",
                "taskId": "TASK-003",
                "users": ["USER-001"],
                "users_involved": [],
                "mentioned_users": [],
                "isRead": True,
                "createdAt": "2025-10-24T09:00:00",
            },
            "NOTIF-006": {
                "notificationId": "NOTIF-006",
                "changeType": "new_comment",
                "taskId": "TASK-004",
                "users": [],
                "users_involved": ["USER-002"],
                "mentioned_users": [],
                "isRead": False,
                "createdAt": "2025-10-24T14:00:00",
            },
        }
        self.fake_notifications.docs = dict(self.test_notifications)

    def tearDown(self):
        self.fake_notifications.docs.clear()

    # --- Health Check ----------------------------------------------
    def test_health_check(self):
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["status"], "healthy")
        self.assertEqual(data["service"], "notification-center-api")

    # --- get_user_notifications ------------------------------------
    def test_get_user_notifications_success(self):
        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        self.assertIn("task_notifications", data)
        self.assertIn("comment_notifications", data)
        self.assertIn("total", data)
        
        # USER-001 should have 2 task notifications and 2 comment notifications (all unread)
        self.assertEqual(len(data["task_notifications"]), 2)
        self.assertEqual(len(data["comment_notifications"]), 2)
        self.assertEqual(data["total"], 4)

    def test_get_user_notifications_empty(self):
        r = self.client.get("/notifications/USER-NONEXISTENT")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        self.assertEqual(len(data["task_notifications"]), 0)
        self.assertEqual(len(data["comment_notifications"]), 0)
        self.assertEqual(data["total"], 0)

    def test_get_user_notifications_missing_user_id(self):
        r = self.client.get("/notifications/")
        self.assertEqual(r.status_code, 404)  # Flask returns 404 for missing route param

    def test_get_user_notifications_missing_user_parameter_returns_400(self):
        with self.service.app.test_request_context("/notifications/"):
            response = self.service.get_user_notifications("")

        resp, status = response
        self.assertEqual(status, 400)
        data = resp.get_json()
        self.assertIn("error", data)
        self.assertIn("Missing user_id parameter", data["error"])

    def test_get_user_notifications_categorizes_correctly(self):
        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        # Check task notification types
        task_types = [n["changeType"] for n in data["task_notifications"]]
        self.assertIn("new_task", task_types)
        self.assertIn("status_change", task_types)
        
        # Check comment notification types
        comment_types = [n["changeType"] for n in data["comment_notifications"]]
        self.assertIn("new_comment", comment_types)
        self.assertIn("mention", comment_types)

    def test_get_user_notifications_filters_by_users_field(self):
        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        # Should include NOTIF-001 and NOTIF-002 from users field
        notif_ids = [n["notificationId"] for n in data["task_notifications"]]
        self.assertIn("NOTIF-001", notif_ids)
        self.assertIn("NOTIF-002", notif_ids)

    def test_get_user_notifications_filters_by_users_involved_field(self):
        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        # Should include NOTIF-003 from users_involved field
        notif_ids = [n["notificationId"] for n in data["comment_notifications"]]
        self.assertIn("NOTIF-003", notif_ids)

    def test_get_user_notifications_comment_branch_append_logic(self):
        self.fake_notifications.docs["NOTIF-COMMENT"] = {
            "notificationId": "NOTIF-COMMENT",
            "changeType": "new_comment",
            "users": [],
            "users_involved": ["USER-COM"],
            "mentioned_users": [],
            "isRead": False,
        }

        self.fake_notifications.docs["NOTIF-MENTION"] = {
            "notificationId": "NOTIF-MENTION",
            "changeType": "mention",
            "users": [],
            "users_involved": [],
            "mentioned_users": ["USER-COM"],
            "isRead": False,
        }

        with self.service.app.test_request_context("/notifications/USER-COM"):
            response = self.service.get_user_notifications("USER-COM")

        resp, status = response
        self.assertEqual(status, 200)
        data = resp.get_json()
        comment_ids = [n["notificationId"] for n in data["comment_notifications"]]
        self.assertIn("NOTIF-COMMENT", comment_ids)
        self.assertIn("NOTIF-MENTION", comment_ids)

    def test_get_user_notifications_filters_by_mentioned_users_field(self):
        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        # Should include NOTIF-004 from mentioned_users field
        notif_ids = [n["notificationId"] for n in data["comment_notifications"]]
        self.assertIn("NOTIF-004", notif_ids)

    def test_get_user_notifications_excludes_read_notifications(self):
        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        # Should not include NOTIF-005 (isRead=True)
        all_notif_ids = [n["notificationId"] for n in data["task_notifications"] + data["comment_notifications"]]
        self.assertNotIn("NOTIF-005", all_notif_ids)

    def test_get_user_notifications_excludes_other_users(self):
        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        # Should not include NOTIF-006 (for USER-002)
        all_notif_ids = [n["notificationId"] for n in data["task_notifications"] + data["comment_notifications"]]
        self.assertNotIn("NOTIF-006", all_notif_ids)

    def test_get_user_notifications_exception_handling(self):
        # Force an exception
        original_find = self.fake_notifications.find

        def failing_find(*args, **kwargs):
            raise Exception("Database error")

        self.fake_notifications.find = failing_find

        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertIn("error", data)

        # Restore
        self.fake_notifications.find = original_find

    # --- get_read_notifications ------------------------------------
    def test_get_read_notifications_success(self):
        r = self.client.get("/notifications/USER-001/read")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        self.assertIn("task_notifications", data)
        self.assertIn("comment_notifications", data)
        self.assertIn("total", data)
        
        # USER-001 should have 1 read notification
        self.assertEqual(data["total"], 1)
        self.assertEqual(len(data["task_notifications"]), 1)
        self.assertEqual(data["task_notifications"][0]["notificationId"], "NOTIF-005")

    def test_get_read_notifications_empty(self):
        r = self.client.get("/notifications/USER-NONEXISTENT/read")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        self.assertEqual(len(data["task_notifications"]), 0)
        self.assertEqual(len(data["comment_notifications"]), 0)
        self.assertEqual(data["total"], 0)

    def test_get_read_notifications_missing_user_id(self):
        r = self.client.get("/notifications//read")
        # Flask may return 308 (redirect) or 404 depending on trailing slash handling
        self.assertIn(r.status_code, [308, 404])

    def test_get_read_notifications_excludes_unread(self):
        r = self.client.get("/notifications/USER-001/read")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        # Should not include unread notifications
        all_notif_ids = [n["notificationId"] for n in data["task_notifications"] + data["comment_notifications"]]
        self.assertNotIn("NOTIF-001", all_notif_ids)
        self.assertNotIn("NOTIF-002", all_notif_ids)
        self.assertNotIn("NOTIF-003", all_notif_ids)
        self.assertNotIn("NOTIF-004", all_notif_ids)

    def test_get_read_notifications_exception_handling(self):
        original_find = self.fake_notifications.find

        def failing_find(*args, **kwargs):
            raise Exception("Database error")

        self.fake_notifications.find = failing_find

        r = self.client.get("/notifications/USER-001/read")
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertIn("error", data)

        # Restore
        self.fake_notifications.find = original_find

    # --- mark_notification_read ------------------------------------
    def test_mark_notification_read_success(self):
        # Verify notification is unread
        self.assertFalse(self.fake_notifications.docs["NOTIF-001"]["isRead"])
        
        r = self.client.post(
            "/notifications/mark-read",
            json={"notificationId": "NOTIF-001"}
        )
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["message"], "Notification marked as read")
        
        # Verify notification is now read
        self.assertTrue(self.fake_notifications.docs["NOTIF-001"]["isRead"])
        self.assertIn("updatedAt", self.fake_notifications.docs["NOTIF-001"])

    def test_mark_notification_read_missing_notification_id(self):
        r = self.client.post("/notifications/mark-read", json={})
        self.assertEqual(r.status_code, 400)
        data = r.get_json()
        self.assertIn("error", data)
        self.assertIn("Missing notificationId", data["error"])

    def test_mark_notification_read_no_json_body(self):
        r = self.client.post("/notifications/mark-read")
        # Flask may return 400 or 500 depending on error handling
        self.assertIn(r.status_code, [400, 500])
        data = r.get_json()
        self.assertIn("error", data)

    def test_mark_notification_read_notification_not_found(self):
        r = self.client.post(
            "/notifications/mark-read",
            json={"notificationId": "NOTIF-NONEXISTENT"}
        )
        self.assertEqual(r.status_code, 404)
        data = r.get_json()
        self.assertIn("error", data)
        self.assertIn("Notification not found", data["error"])

    def test_mark_notification_read_exception_handling(self):
        original_update = self.fake_notifications.update_one

        def failing_update(*args, **kwargs):
            raise Exception("Database error")

        self.fake_notifications.update_one = failing_update

        r = self.client.post(
            "/notifications/mark-read",
            json={"notificationId": "NOTIF-001"}
        )
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertIn("error", data)

        # Restore
        self.fake_notifications.update_one = original_update

    def test_mark_notification_read_multiple_times(self):
        # Mark as read first time
        r1 = self.client.post(
            "/notifications/mark-read",
            json={"notificationId": "NOTIF-001"}
        )
        self.assertEqual(r1.status_code, 200)
        
        # Mark as read second time (should still succeed)
        r2 = self.client.post(
            "/notifications/mark-read",
            json={"notificationId": "NOTIF-001"}
        )
        self.assertEqual(r2.status_code, 200)

    # --- Edge Cases ------------------------------------------------
    def test_fake_collection_find_with_projection(self):
        """Test FakeCollection find with projection"""
        results = list(self.fake_notifications.find({}, {"_id": 0}))
        self.assertGreater(len(results), 0)
        for result in results:
            self.assertNotIn("_id", result)

    def test_fake_collection_find_without_query(self):
        """Test FakeCollection find without query returns all documents"""
        results = list(self.fake_notifications.find())
        self.assertEqual(len(results), len(self.test_notifications))

    def test_fake_update_result(self):
        """Test FakeUpdateResult class"""
        result = FakeUpdateResult(matched_count=1)
        self.assertEqual(result.matched_count, 1)
        
        result_zero = FakeUpdateResult()
        self.assertEqual(result_zero.matched_count, 0)

    def test_fake_cursor_sort(self):
        """Test FakeCursor sort method"""
        cursor = FakeCursor([{"a": 1}, {"b": 2}])
        sorted_cursor = cursor.sort("field", -1)
        self.assertEqual(sorted_cursor, cursor)

    def test_notification_categorization_owner_change(self):
        """Test that owner_change is categorized as task notification"""
        self.fake_notifications.docs["NOTIF-007"] = {
            "notificationId": "NOTIF-007",
            "changeType": "owner_change",
            "taskId": "TASK-005",
            "users": ["USER-001"],
            "users_involved": [],
            "mentioned_users": [],
            "isRead": False,
        }
        
        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        notif_ids = [n["notificationId"] for n in data["task_notifications"]]
        self.assertIn("NOTIF-007", notif_ids)

    def test_notification_categorization_task_deleted(self):
        """Test that task_deleted is categorized as task notification"""
        self.fake_notifications.docs["NOTIF-008"] = {
            "notificationId": "NOTIF-008",
            "changeType": "task_deleted",
            "taskId": "TASK-006",
            "users": ["USER-001"],
            "users_involved": [],
            "mentioned_users": [],
            "isRead": False,
        }
        
        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        notif_ids = [n["notificationId"] for n in data["task_notifications"]]
        self.assertIn("NOTIF-008", notif_ids)

    def test_notification_with_unknown_change_type(self):
        """Test notification with unknown changeType is not categorized"""
        self.fake_notifications.docs["NOTIF-009"] = {
            "notificationId": "NOTIF-009",
            "changeType": "unknown_type",
            "taskId": "TASK-007",
            "users": ["USER-001"],
            "users_involved": [],
            "mentioned_users": [],
            "isRead": False,
        }
        
        r = self.client.get("/notifications/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        # Should not be in either category
        task_ids = [n["notificationId"] for n in data["task_notifications"]]
        comment_ids = [n["notificationId"] for n in data["comment_notifications"]]
        self.assertNotIn("NOTIF-009", task_ids)
        self.assertNotIn("NOTIF-009", comment_ids)

    def test_multiple_users_in_same_notification(self):
        """Test notification with multiple users"""
        self.fake_notifications.docs["NOTIF-010"] = {
            "notificationId": "NOTIF-010",
            "changeType": "new_task",
            "taskId": "TASK-008",
            "users": ["USER-001", "USER-002", "USER-003"],
            "users_involved": [],
            "mentioned_users": [],
            "isRead": False,
        }
        
        # Check USER-001 can see it
        r1 = self.client.get("/notifications/USER-001")
        self.assertEqual(r1.status_code, 200)
        data1 = r1.get_json()
        notif_ids1 = [n["notificationId"] for n in data1["task_notifications"]]
        self.assertIn("NOTIF-010", notif_ids1)
        
        # Check USER-002 can see it
        r2 = self.client.get("/notifications/USER-002")
        self.assertEqual(r2.status_code, 200)
        data2 = r2.get_json()
        notif_ids2 = [n["notificationId"] for n in data2["task_notifications"] + data2["comment_notifications"]]
        self.assertIn("NOTIF-010", notif_ids2)


if __name__ == "__main__":
    unittest.main(verbosity=2)
