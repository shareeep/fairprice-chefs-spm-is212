import unittest
import types
import importlib
from unittest.mock import MagicMock
from bson.objectid import ObjectId

# -------- Fake MongoDB Collection ---------------------------------
class FakeInsertOneResult:
    def __init__(self, inserted_id=None):
        self.inserted_id = inserted_id

class FakeUpdateResult:
    def __init__(self, matched_count=0):
        self.matched_count = matched_count

class FakeDeleteResult:
    def __init__(self, deleted_count=0):
        self.deleted_count = deleted_count

class FakeCollection:
    def __init__(self):
        self.docs = {}

    def insert_one(self, doc):
        sid = doc.get("subtaskId")
        if isinstance(sid, str) and len(sid) == 24 and all(c in "0123456789abcdef" for c in sid.lower()):
            doc["_id"] = ObjectId(sid)
        self.docs[sid] = dict(doc)
        return FakeInsertOneResult(sid)
    
    if __name__ == "__main__": # pragma: no cover 
        app.run(host="0.0.0.0", port=5799, debug=True) # pragma: no cover

    def find(self, query=None, projection=None):
        task_id = query["$or"][0]["parentTaskId"]
        results = []
        for v in self.docs.values():
            if v.get("parentTaskId") == task_id:
                d = dict(v)
                if projection and projection.get("_id") == 0:
                    d.pop("_id", None)
                results.append(d)
        return results

    def update_one(self, query, update):
        key = None
        if "_id" in query:
            for k, v in self.docs.items():
                if v.get("_id") == query["_id"]:
                    key = k
                    break
        else:
            key = query.get("subtaskId")

        if key is None or key not in self.docs:
            return FakeUpdateResult(0)
        if "$set" in update:
            self.docs[key].update(update["$set"])
        return FakeUpdateResult(1)

    def delete_one(self, query):
        key = query.get("subtaskId")
        if key in self.docs:
            del self.docs[key]
            return FakeDeleteResult(1)
        return FakeDeleteResult(0)
    
    if __name__ == "__main__": # pragma: no cover  
        app.run(host="0.0.0.0", port=5799, debug=True) # pragma: no cover  

# -------- Test Utilities ------------------------------------------
def load_app_with_fake(fake_collection, forced_id="SUB-001"):
    import sys
    sys.modules["connection"] = types.ModuleType("connection")
    sys.modules["connection"].get_mongodb_connection = lambda: (None, None, fake_collection)
    import subtasks
    importlib.reload(subtasks)
    subtasks.generate_subtask_id = MagicMock(return_value=forced_id)
    app = subtasks.app
    return subtasks, app.test_client()


# -------- Test Cases ----------------------------------------------
class TestSubtasks(unittest.TestCase):
    def setUp(self):
        self.fake = FakeCollection()
        self.subtasks, self.client = load_app_with_fake(self.fake, forced_id="SUB-001")

    def tearDown(self):
        self.fake.docs.clear()

    # --- Health ----------------------------------------------------
    def test_health(self):
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json()["status"], "healthy")

    # --- GET -------------------------------------------------------
    def test_get_subtasks_empty_returns_list(self):
        r = self.client.get("/get_subtasks/UNKNOWN")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json(), [])

    def test_get_subtasks_server_error(self):
        class Boom:
            def find(self, *a, **k): raise RuntimeError("boom")
        self.subtasks.subtasks = Boom()
        r = self.client.get("/get_subtasks/ANY")
        self.assertEqual(r.status_code, 500)
        self.assertIn("Internal server error", r.get_json()["error"])

    def test_get_subtasks_missing_taskId_400(self):
        with self.subtasks.app.test_request_context():
            resp, code = self.subtasks.get_subtasks(None)
        self.assertEqual(code, 400)
        self.assertIn("Missing taskId", resp.get_json()["error"])

    # --- POST add_subtask ------------------------------------------
    def test_add_subtask_missing_fields(self):
        r = self.client.post("/add_subtask", json={})
        self.assertEqual(r.status_code, 400)
        self.assertIn("Missing required fields", r.get_json()["message"])

    def test_add_subtask_success(self):
        payload = {
            "parentTaskId": "TASK-X",
            "creatorId": "U1",
            "ownerId": "U2",
            "title": "Title",
            "description": "Desc",
            "priority": 5,
            "assigned_users": ["U2"],
            "due_date": "2030-01-01"
        }
        r = self.client.post("/add_subtask", json=payload)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.fake.docs["SUB-001"]["status"], "to_do")

    # --- PUT update_subtask_status ---------------------------------
    def test_update_status_missing_fields_400(self):
        r = self.client.put("/update_subtask_status", json={"subtaskId": "X"})
        self.assertEqual(r.status_code, 400)

    def test_update_status_not_found_404(self):
        r = self.client.put("/update_subtask_status", json={"subtaskId": "NOPE", "status": "X"})
        self.assertEqual(r.status_code, 404)

    def test_update_status_success_subtaskId_branch(self):
        self.test_add_subtask_success()
        r = self.client.put("/update_subtask_status", json={"subtaskId": "SUB-001", "status": "In Progress"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.fake.docs["SUB-001"]["status"], "In Progress")

    def test_update_status_success_objectid_branch(self):
        self.fake = FakeCollection()
        valid_hex = "64a1f2b3c4d5e6f7080910ab"
        self.subtasks, self.client = load_app_with_fake(self.fake, forced_id=valid_hex)
        payload = {
            "parentTaskId": "TASK-OID",
            "creatorId": "U1",
            "ownerId": "U2",
            "title": "OID path",
            "description": "Desc",
            "priority": 1,
            "assigned_users": ["U2"],
            "due_date": "2030-01-01"
        }
        self.client.post("/add_subtask", json=payload)
        r = self.client.put("/update_subtask_status", json={"subtaskId": valid_hex, "status": "Done"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.fake.docs[valid_hex]["status"], "Done")
    if __name__ == "__main__":  # pragma: no cover
        app.run(host="0.0.0.0", port=5799, debug=True) # pragma: no cover

    def test_update_status_exception_500(self):
        self.test_add_subtask_success()
        class Boom:
            def update_one(self, *a, **k): raise RuntimeError("boom")
        self.subtasks.subtasks = Boom()
        r = self.client.put("/update_subtask_status", json={"subtaskId": "SUB-001", "status": "whatever"})
        self.assertEqual(r.status_code, 500)
        self.assertIn("error", r.get_json())

    # --- PATCH update_subtask_details -------------------------------
    def test_update_details_missing_id_400(self):
        r = self.client.patch("/update_subtask_details", json={"title": "x"})
        self.assertEqual(r.status_code, 400)

    def test_update_details_no_valid_fields_400(self):
        self.test_add_subtask_success()
        r = self.client.patch("/update_subtask_details", json={"subtaskId": "SUB-001", "unknownField": 1})
        self.assertEqual(r.status_code, 400)

    def test_update_details_not_found_404(self):
        r = self.client.patch("/update_subtask_details", json={"subtaskId": "NOPE", "title": "t"})
        self.assertEqual(r.status_code, 404)

    def test_update_details_success_both_fields(self):
        self.test_add_subtask_success()
        r = self.client.patch("/update_subtask_details", json={"subtaskId": "SUB-001", "title": "New", "priority": 9})
        self.assertEqual(r.status_code, 200)

    def test_update_details_objectid_branch_success(self):
        from bson.objectid import ObjectId # pragma: no cover
        valid_hex = "64a1f2b3c4d5e6f7080910ab"
        self.fake = FakeCollection()
        self.subtasks, self.client = load_app_with_fake(self.fake, forced_id=valid_hex)
        payload = {
            "parentTaskId": "TASK-OID2",
            "creatorId": "U1",
            "ownerId": "U2",
            "title": "OID details path",
            "description": "Desc",
            "priority": 1,
            "assigned_users": ["U2"],
            "due_date": "2030-01-01",
        }
        self.client.post("/add_subtask", json=payload)
        r = self.client.patch("/update_subtask_details", json={"subtaskId": valid_hex, "title": "Updated OID", "priority": 3})
        self.assertEqual(r.status_code, 200)
        self.assertIsInstance(self.fake.docs[valid_hex]["_id"], ObjectId)

    def test_update_details_exception_500(self):
        self.test_add_subtask_success()
        class BoomUpdate(FakeCollection):
            def update_one(self, *a, **k): raise RuntimeError("boom")
        self.subtasks.subtasks = BoomUpdate()
        r = self.client.patch("/update_subtask_details", json={"subtaskId": "SUB-001", "title": "x"})
        self.assertEqual(r.status_code, 500)

    # --- DELETE -----------------------------------------------------
    def test_delete_not_found(self):
        r = self.client.delete("/delete_subtask/NOPE")
        self.assertEqual(r.status_code, 404)

    def test_delete_success(self):
        self.test_add_subtask_success()
        r = self.client.delete("/delete_subtask/SUB-001")
        self.assertEqual(r.status_code, 200)

    def test_delete_subtask_missing_id_400(self):
        with self.subtasks.app.test_request_context():
            resp, code = self.subtasks.delete_subtask("")
        self.assertEqual(code, 400)

if __name__ == "__main__":
    unittest.main(verbosity=2) # pragma: no cover