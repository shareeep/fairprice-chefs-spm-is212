import importlib.util
import sys
import types
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]

REPO_ROOT = ROOT.parent

REPORTS_PATH = ROOT / "reports-service" / "reports.py"
TEAM_SUMMARY_PATH = ROOT / "team-summary-service" / "app.py"
TIMESHEET_PATH = ROOT / "timesheet" / "timesheet.py"


class DummyCollection:
    def __init__(self, documents=None):
        self._documents = documents or []
        self.saved = []
        self.dropped = []

    def _match(self, doc, query):
        if not query:
            return True
        for key, expected in query.items():
            if key == "$and":
                return all(self._match(doc, condition) for condition in expected)
            if key == "$or":
                return any(self._match(doc, condition) for condition in expected)
            value = doc.get(key)
            if isinstance(expected, dict):
                if "$in" in expected:
                    if isinstance(value, list):
                        if not any(item in expected["$in"] for item in value):
                            return False
                    elif value not in expected["$in"]:
                        return False
                elif "$regex" in expected:
                    if not isinstance(value, str):
                        return False
                    pattern = expected["$regex"].lower()
                    if pattern not in value.lower():
                        return False
                elif "$ne" in expected:
                    if value == expected["$ne"]:
                        return False
                else:
                    if value != expected.get("$eq"):
                        return False
            else:
                if value != expected:
                    return False
        return True

    def find(self, query=None, projection=None):
        if callable(self._documents):
            return list(self._documents(query, projection))
        if query:
            return [doc for doc in self._documents if self._match(doc, query)]
        return list(self._documents)

    def find_one(self, query=None, projection=None):
        for doc in self.find(query, projection):
            return dict(doc)
        return None

    def aggregate(self, pipeline):
        return list(self._documents)

    def distinct(self, key):
        values = set()
        for doc in self.find():
            if key in doc:
                values.add(doc[key])
        return list(values)

    def update_one(self, *args, **kwargs):
        self.saved.append((args, kwargs))

    def create_index(self, *args, **kwargs):
        self.saved.append((args, kwargs))

    def find_one_and_update(self, filter, update, **kwargs):
        doc = dict(filter)
        doc.update(update.get("$set", {}))
        doc.update(update.get("$setOnInsert", {}))
        return doc


class DummyDB(dict):
    def __init__(self, **collections):
        super().__init__(**collections)
        self.dropped = []

    def __getitem__(self, item):
        value = super().get(item)
        if value is None:
            value = DummyCollection([])
            self[item] = value
        return value

    def list_collection_names(self):
        return list(self.keys())

    def drop_collection(self, name):
        self.dropped.append(name)


class DummyClient:
    def __init__(self, db):
        self._db = db
        self.admin = type("Admin", (), {"command": staticmethod(lambda *_a, **_k: None)})

    def __getitem__(self, name):
        return self._db


class DummyScheduler:
    def __init__(self, *args, **kwargs):
        self.jobs = []
        self.running = False

    def add_job(self, func, trigger):
        self.jobs.append((func, trigger))

    def start(self):
        self.running = True


@pytest.fixture
def load_reports_module(monkeypatch):
    db = DummyDB(
        projects=DummyCollection([]),
        timesheets=DummyCollection([]),
    )
    tasks_collection = DummyCollection([])
    subtasks_collection = DummyCollection([])

    def fake_get_connection():
        return DummyClient(db), db, tasks_collection, subtasks_collection

    connection_stub = types.ModuleType("connection")
    connection_stub.get_mongodb_connection = staticmethod(fake_get_connection)
    monkeypatch.setitem(sys.modules, "connection", connection_stub)

    spec = importlib.util.spec_from_file_location("reports", REPORTS_PATH)
    module = importlib.util.module_from_spec(spec)
    sys.modules["reports"] = module
    spec.loader.exec_module(module)
    module._test_handles = {
        "db": db,
        "tasks": tasks_collection,
        "subtasks": subtasks_collection,
    }
    return module


@pytest.fixture
def load_team_summary_module(monkeypatch):
    tasks = DummyCollection([])
    projects = DummyCollection([])
    team_reports = DummyCollection([])
    db = DummyDB(team_reports=team_reports)

    def fake_get_connection():
        return DummyClient(db), db, tasks, projects

    connection_stub = types.ModuleType("connection")
    connection_stub.get_mongodb_connection = staticmethod(fake_get_connection)
    monkeypatch.setitem(sys.modules, "connection", connection_stub)

    sched_pkg = types.ModuleType("apscheduler.schedulers.background")
    sched_pkg.BackgroundScheduler = DummyScheduler
    monkeypatch.setitem(sys.modules, "apscheduler.schedulers.background", sched_pkg)

    cron_pkg = types.ModuleType("apscheduler.triggers.cron")
    cron_pkg.CronTrigger = lambda **kwargs: ("cron", kwargs)
    monkeypatch.setitem(sys.modules, "apscheduler.triggers.cron", cron_pkg)

    spec = importlib.util.spec_from_file_location("team_summary_app", TEAM_SUMMARY_PATH)
    module = importlib.util.module_from_spec(spec)
    sys.modules["app"] = module
    spec.loader.exec_module(module)
    module._test_handles = {
        "tasks": tasks,
        "projects": projects,
        "team_reports": team_reports,
        "db": db,
    }
    return module


class DummyMongoCollection(DummyCollection):
    def __init__(self, documents=None):
        super().__init__(documents or [])
        self.indexes = []

    def create_index(self, keys, name=None, unique=False):
        self.indexes.append((keys, name, unique))

    def find_one_and_update(self, filter, update, **kwargs):
        doc = dict(filter)
        doc.update(update.get("$set", {}))
        doc.update(update.get("$setOnInsert", {}))
        return doc

    def count_documents(self, query):
        return len(self.find(query))


class DummyMongoDB(DummyDB):
    def __init__(self):
        super().__init__()
        self["timesheets"] = DummyMongoCollection([])
        self["projects"] = DummyMongoCollection([])
        self["tasks"] = DummyMongoCollection([])


class DummyMongoClient:
    def __init__(self, *args, **kwargs):
        self.db = DummyMongoDB()
        self.admin = type("Admin", (), {"command": staticmethod(lambda *_a, **_k: None)})

    def __getitem__(self, name):
        return self.db


@pytest.fixture
def load_timesheet_module(monkeypatch):
    dummy_client = DummyMongoClient()

    requests_stub = types.ModuleType("requests")
    requests_stub.get = lambda *args, **kwargs: type("Resp", (), {"status_code": 404, "json": staticmethod(lambda: {})})()
    monkeypatch.setitem(sys.modules, "requests", requests_stub)

    jwt_stub = types.ModuleType("jwt")
    jwt_stub.decode = lambda token, secret, algorithms=None, audience=None: {
        "sub": "user-1",
        "email": "user@example.com",
        "user_role": "staff",
        "username": "User",
        "team": "A",
        "department": "Engineering",
    }
    monkeypatch.setitem(sys.modules, "jwt", jwt_stub)

    pymongo_pkg = types.ModuleType("pymongo")
    pymongo_pkg.MongoClient = DummyMongoClient
    pymongo_pkg.ASCENDING = 1
    pymongo_pkg.ReturnDocument = type("ReturnDocument", (), {"AFTER": "after"})
    monkeypatch.setitem(sys.modules, "pymongo", pymongo_pkg)

    pymongo_db_pkg = types.ModuleType("pymongo.database")
    pymongo_db_pkg.Database = object
    monkeypatch.setitem(sys.modules, "pymongo.database", pymongo_db_pkg)

    pymongo_errors_pkg = types.ModuleType("pymongo.errors")
    pymongo_errors_pkg.PyMongoError = Exception
    monkeypatch.setitem(sys.modules, "pymongo.errors", pymongo_errors_pkg)

    monkeypatch.setenv("SUPABASE_JWT_SECRET", "secret")
    monkeypatch.setenv("MONGODB_URI", "mongodb://example")

    spec = importlib.util.spec_from_file_location("timesheet_app", TIMESHEET_PATH)
    module = importlib.util.module_from_spec(spec)
    sys.modules["timesheet"] = module
    spec.loader.exec_module(module)
    module.client = dummy_client
    module.db = dummy_client.db
    module.timesheets = dummy_client.db["timesheets"]
    module.projects = dummy_client.db["projects"]
    module.tasks = dummy_client.db["tasks"]
    return module
