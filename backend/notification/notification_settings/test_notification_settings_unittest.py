import unittest
import types
import importlib
from unittest.mock import MagicMock, patch, Mock
from datetime import datetime


# -------- Fake MongoDB Collection ---------------------------------
class FakeUpdateResult:
    def __init__(self, matched_count=0, modified_count=0, upserted_id=None):
        self.matched_count = matched_count
        self.modified_count = modified_count
        self.upserted_id = upserted_id


class FakeCollection:
    def __init__(self):
        self.docs = {}

    def find(self, query):
        """Support finding by owner_id"""
        results = []
        if "owner_id" in query:
            for doc in self.docs.values():
                if doc.get("owner_id") == query["owner_id"]:
                    results.append(dict(doc))
        return results

    def update_one(self, query, update, upsert=False):
        """Support update with upsert"""
        owner_id = query.get("owner_id")
        project_id = query.get("project_id")
        
        key = f"{owner_id}:{project_id}"
        
        if key in self.docs:
            # Update existing
            if "$set" in update:
                self.docs[key].update(update["$set"])
            return FakeUpdateResult(matched_count=1, modified_count=1)
        elif upsert:
            # Insert new
            new_doc = {
                "_id": f"fake-id-{len(self.docs)}",
                "owner_id": owner_id,
                "project_id": project_id,
            }
            if "$set" in update:
                new_doc.update(update["$set"])
            self.docs[key] = new_doc
            return FakeUpdateResult(matched_count=0, modified_count=0, upserted_id=new_doc["_id"])
        else:
            # Not found and no upsert
            return FakeUpdateResult(matched_count=0, modified_count=0)


# -------- Test Utilities ------------------------------------------
def load_app_with_fakes(fake_notification_settings):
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
                "notification_settings": fake_notification_settings,
            })

        def __getitem__(self, key):
            if key == "fairprice_db":
                return self._db
            return None

    sys.modules["pymongo"].MongoClient = FakeMongoClient

    # Import and reload the module
    import notification_settings

    importlib.reload(notification_settings)

    return notification_settings, notification_settings.app.test_client()


# -------- Test Cases ----------------------------------------------
class TestNotificationSettings(unittest.TestCase):
    def setUp(self):
        self.fake_notification_settings = FakeCollection()

        self.service, self.client = load_app_with_fakes(
            self.fake_notification_settings
        )

        # Setup test data
        self.fake_notification_settings.docs["USER-001:PROJECT-001"] = {
            "_id": "setting-001",
            "owner_id": "USER-001",
            "project_id": "PROJECT-001",
            "allowEmailTask": True,
            "allowInAppTask": True,
            "allowEmailDeadline": False,
            "allowInAppDeadline": False,
            "allowEmailComments": True,
            "allowInAppComments": True,
            "updated_at": datetime.utcnow(),
        }

        self.fake_notification_settings.docs["USER-001:PROJECT-002"] = {
            "_id": "setting-002",
            "owner_id": "USER-001",
            "project_id": "PROJECT-002",
            "allowEmailTask": False,
            "allowInAppTask": False,
            "allowEmailDeadline": True,
            "allowInAppDeadline": True,
            "allowEmailComments": False,
            "allowInAppComments": False,
            "updated_at": datetime.utcnow(),
        }

    def tearDown(self):
        self.fake_notification_settings.docs.clear()

    # --- Health Check ----------------------------------------------
    def test_health_check(self):
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["status"], "healthy")
        self.assertEqual(data["service"], "notification-settings")

    # --- GET /settings/<user_id> -----------------------------------
    def test_get_settings_success(self):
        r = self.client.get("/settings/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertIn("settings", data)
        self.assertEqual(len(data["settings"]), 2)
        
        # Verify _id is converted to string
        for setting in data["settings"]:
            self.assertIsInstance(setting["_id"], str)

    def test_get_settings_empty(self):
        r = self.client.get("/settings/USER-NONEXISTENT")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertIn("settings", data)
        self.assertEqual(len(data["settings"]), 0)

    def test_get_settings_single_project(self):
        r = self.client.get("/settings/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        
        # Verify all settings are returned
        settings = data["settings"]
        project_ids = [s["project_id"] for s in settings]
        self.assertIn("PROJECT-001", project_ids)
        self.assertIn("PROJECT-002", project_ids)

    def test_get_settings_exception(self):
        original_find = self.fake_notification_settings.find

        def failing_find(query):
            raise Exception("Database error")

        self.fake_notification_settings.find = failing_find

        r = self.client.get("/settings/USER-001")
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertIn("error", data)

        # Restore
        self.fake_notification_settings.find = original_find

    def test_get_settings_verifies_owner_id(self):
        r = self.client.get("/settings/USER-001")
        data = r.get_json()
        
        # All settings should belong to USER-001
        for setting in data["settings"]:
            self.assertEqual(setting["owner_id"], "USER-001")

    # --- PATCH /settings/<user_id> ---------------------------------
    def test_update_settings_success_existing(self):
        payload = {
            "project_id": "PROJECT-001",
            "allowEmailTask": False,
            "allowInAppTask": False,
        }
        
        r = self.client.patch("/settings/USER-001", json=payload)
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["matched"], 1)
        self.assertEqual(data["modified"], 1)
        self.assertIsNone(data["upserted_id"])

    def test_update_settings_upsert_new(self):
        payload = {
            "project_id": "PROJECT-NEW",
            "allowEmailTask": True,
            "allowInAppTask": True,
        }
        
        r = self.client.patch("/settings/USER-002", json=payload)
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["matched"], 0)
        self.assertEqual(data["modified"], 0)
        self.assertIsNotNone(data["upserted_id"])

    def test_update_settings_missing_project_id(self):
        payload = {
            "allowEmailTask": True,
        }
        
        r = self.client.patch("/settings/USER-001", json=payload)
        self.assertEqual(r.status_code, 400)
        data = r.get_json()
        self.assertIn("error", data)
        self.assertIn("project_id", data["error"])

    def test_update_settings_missing_flags(self):
        payload = {
            "project_id": "PROJECT-001",
        }
        
        r = self.client.patch("/settings/USER-001", json=payload)
        self.assertEqual(r.status_code, 400)
        data = r.get_json()
        self.assertIn("error", data)
        self.assertIn("at least one flag", data["error"])

    def test_update_settings_empty_payload(self):
        r = self.client.patch("/settings/USER-001", json={})
        self.assertEqual(r.status_code, 400)
        data = r.get_json()
        self.assertIn("error", data)

    def test_update_settings_no_json(self):
        # When no JSON is provided, Flask may return different status codes
        # depending on how it handles the request
        r = self.client.patch("/settings/USER-001", headers={"Content-Type": "application/json"})
        # With empty JSON body, should return 400 for missing required fields
        self.assertIn(r.status_code, [400, 500])
        data = r.get_json()
        self.assertIn("error", data)

    def test_update_settings_all_flags(self):
        payload = {
            "project_id": "PROJECT-001",
            "allowEmailTask": True,
            "allowInAppTask": True,
            "allowEmailDeadline": True,
            "allowInAppDeadline": True,
            "allowEmailComments": True,
            "allowInAppComments": True,
        }
        
        r = self.client.patch("/settings/USER-001", json=payload)
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["matched"], 1)

        # Verify the settings were updated
        updated_setting = self.fake_notification_settings.docs["USER-001:PROJECT-001"]
        self.assertTrue(updated_setting["allowEmailTask"])
        self.assertTrue(updated_setting["allowInAppTask"])
        self.assertTrue(updated_setting["allowEmailDeadline"])
        self.assertTrue(updated_setting["allowInAppDeadline"])
        self.assertTrue(updated_setting["allowEmailComments"])
        self.assertTrue(updated_setting["allowInAppComments"])

    def test_update_settings_partial_flags(self):
        payload = {
            "project_id": "PROJECT-001",
            "allowEmailTask": False,
        }
        
        r = self.client.patch("/settings/USER-001", json=payload)
        self.assertEqual(r.status_code, 200)

        # Only specified flag should be updated
        updated_setting = self.fake_notification_settings.docs["USER-001:PROJECT-001"]
        self.assertFalse(updated_setting["allowEmailTask"])
        # Other flags should remain unchanged
        self.assertTrue(updated_setting["allowInAppTask"])

    def test_update_settings_ignores_extra_fields(self):
        payload = {
            "project_id": "PROJECT-001",
            "allowEmailTask": False,
            "extraField": "should be ignored",
            "anotherExtra": 123,
        }
        
        r = self.client.patch("/settings/USER-001", json=payload)
        self.assertEqual(r.status_code, 200)

        # Extra fields should not be in the document
        updated_setting = self.fake_notification_settings.docs["USER-001:PROJECT-001"]
        self.assertNotIn("extraField", updated_setting)
        self.assertNotIn("anotherExtra", updated_setting)

    def test_update_settings_exception(self):
        original_update_one = self.fake_notification_settings.update_one

        def failing_update_one(*args, **kwargs):
            raise Exception("Database error")

        self.fake_notification_settings.update_one = failing_update_one

        payload = {
            "project_id": "PROJECT-001",
            "allowEmailTask": False,
        }
        
        r = self.client.patch("/settings/USER-001", json=payload)
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertIn("error", data)

        # Restore
        self.fake_notification_settings.update_one = original_update_one

    def test_update_settings_sets_updated_at(self):
        before_update = datetime.utcnow()
        
        payload = {
            "project_id": "PROJECT-001",
            "allowEmailTask": False,
        }
        
        r = self.client.patch("/settings/USER-001", json=payload)
        self.assertEqual(r.status_code, 200)

        # Verify updated_at was set
        updated_setting = self.fake_notification_settings.docs["USER-001:PROJECT-001"]
        self.assertIn("updated_at", updated_setting)
        # updated_at should be recent
        self.assertIsInstance(updated_setting["updated_at"], datetime)

    def test_update_settings_multiple_flags_various_values(self):
        payload = {
            "project_id": "PROJECT-002",
            "allowEmailTask": True,
            "allowInAppTask": False,
            "allowEmailComments": True,
        }
        
        r = self.client.patch("/settings/USER-001", json=payload)
        self.assertEqual(r.status_code, 200)

        updated_setting = self.fake_notification_settings.docs["USER-001:PROJECT-002"]
        self.assertTrue(updated_setting["allowEmailTask"])
        self.assertFalse(updated_setting["allowInAppTask"])
        self.assertTrue(updated_setting["allowEmailComments"])

    def test_update_settings_upsert_includes_all_fields(self):
        payload = {
            "project_id": "PROJECT-NEW",
            "allowEmailTask": True,
            "allowInAppTask": False,
        }
        
        r = self.client.patch("/settings/USER-NEW", json=payload)
        self.assertEqual(r.status_code, 200)

        # Check the new document was created with all fields
        new_setting = self.fake_notification_settings.docs["USER-NEW:PROJECT-NEW"]
        self.assertEqual(new_setting["owner_id"], "USER-NEW")
        self.assertEqual(new_setting["project_id"], "PROJECT-NEW")
        self.assertTrue(new_setting["allowEmailTask"])
        self.assertFalse(new_setting["allowInAppTask"])
        self.assertIn("updated_at", new_setting)

    # --- Edge Cases ------------------------------------------------
    def test_fake_update_result_class(self):
        """Test FakeUpdateResult class"""
        result = FakeUpdateResult(matched_count=1, modified_count=1, upserted_id="test-id")
        self.assertEqual(result.matched_count, 1)
        self.assertEqual(result.modified_count, 1)
        self.assertEqual(result.upserted_id, "test-id")

    def test_fake_collection_find_returns_list(self):
        """Test that find returns a list"""
        results = self.fake_notification_settings.find({"owner_id": "USER-001"})
        self.assertIsInstance(results, list)

    def test_fake_collection_update_without_upsert(self):
        """Test update_one without upsert on non-existent doc"""
        result = self.fake_notification_settings.update_one(
            {"owner_id": "USER-999", "project_id": "PROJECT-999"},
            {"$set": {"allowEmailTask": True}},
            upsert=False
        )
        self.assertEqual(result.matched_count, 0)
        self.assertEqual(result.modified_count, 0)
        self.assertIsNone(result.upserted_id)

    def test_get_settings_multiple_projects_same_user(self):
        """Test that user can have multiple project settings"""
        # Add another project for USER-001
        self.fake_notification_settings.docs["USER-001:PROJECT-003"] = {
            "_id": "setting-003",
            "owner_id": "USER-001",
            "project_id": "PROJECT-003",
            "allowEmailTask": True,
            "allowInAppTask": True,
            "updated_at": datetime.utcnow(),
        }

        r = self.client.get("/settings/USER-001")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(len(data["settings"]), 3)

    def test_update_settings_boolean_values(self):
        """Test that boolean values are properly handled"""
        payload = {
            "project_id": "PROJECT-001",
            "allowEmailTask": True,
            "allowInAppTask": False,
        }
        
        r = self.client.patch("/settings/USER-001", json=payload)
        self.assertEqual(r.status_code, 200)

        updated_setting = self.fake_notification_settings.docs["USER-001:PROJECT-001"]
        self.assertIs(updated_setting["allowEmailTask"], True)
        self.assertIs(updated_setting["allowInAppTask"], False)


if __name__ == "__main__":
    unittest.main(verbosity=2)
