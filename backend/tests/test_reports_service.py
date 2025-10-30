from datetime import datetime, timedelta
from types import SimpleNamespace
import re

import pytest


class TimesheetStub:
    def __init__(self, aggregates=None, entries=None, departments=None, fail_on=None):
        self.aggregates = aggregates or []
        self.entries = entries or []
        self.departments = departments or []
        self.fail_on = fail_on or set()
        self.recorded_queries = []

    def aggregate(self, pipeline):
        if "aggregate" in self.fail_on:
            raise RuntimeError("boom")
        return list(self.aggregates)

    def find(self, query=None, projection=None):
        self.recorded_queries.append(query)
        if "find" in self.fail_on:
            raise RuntimeError("find failed")
        if query and "department" in query:
            pattern = query["department"].get("$regex", "")
            flags = 0
            if query["department"].get("$options", "").lower() == "i":
                flags = re.IGNORECASE
            compiled = re.compile(pattern, flags)
            return [
                entry
                for entry in self.entries
                if compiled.search(str(entry.get("department", "")))
            ]
        if query and "project_id" in query:
            return [
                entry
                for entry in self.entries
                if entry.get("project_id") == query["project_id"]
            ]
        return list(self.entries)

    def distinct(self, field):
        if "distinct" in self.fail_on:
            raise RuntimeError("distinct failed")
        return self.departments


@pytest.fixture
def reports(load_reports_module):
    module = load_reports_module
    module.timesheets = TimesheetStub()
    module.projects = SimpleNamespace(find_one=lambda *args, **kwargs: None)
    module.tasks = module._test_handles["tasks"]
    module.subtasks = module._test_handles["subtasks"]
    return module


def test_parse_date_and_due_date_helpers(reports):
    assert reports._parse_date_input("2025-05-01T10:00:00") == "2025-05-01T10:00:00"
    assert reports._parse_date_input("01-05-2025").startswith("2025-05-01T00:00:00")
    assert reports._parse_date_input("invalid") is None
    assert reports._parse_date_input("") is None

    due = reports._parse_due_date_ddmmyyyy("02-05-2025")
    assert due == datetime(2025, 5, 2)
    assert reports._parse_due_date_ddmmyyyy("bad") is None
    assert reports._parse_due_date_ddmmyyyy(None) is None


def test_get_unique_staff_ids(reports):
    project = {
        "members": [{"user_id": "1"}, "2", None],
        "owner_id": "3",
    }
    tasks = [
        {"ownerId": "4", "creatorId": "5", "assigned_users": ["6", "", None]},
        {"assigned_users": []},
    ]
    staff = reports._get_unique_staff_ids(project, tasks)
    assert staff == {"1", "2", "3", "4", "5", "6"}


def test_calculate_project_metrics_and_timesheets(reports):
    now = datetime.now()
    overdue_task = {
        "taskId": "t1",
        "status": "in-progress",
        "due_date": (now - timedelta(days=1)).strftime("%d-%m-%Y"),
    }
    done_task = {
        "taskId": "t2",
        "status": "done",
        "due_date": (now + timedelta(days=1)).strftime("%d-%m-%Y"),
    }
    reports.subtasks._documents = lambda query, _: [
        {"status": "done"},
        {"status": "in-progress"},
    ] if query["parentTaskId"] == "t1" else [{"status": "done"}]

    reports.timesheets = TimesheetStub(aggregates=[{"total_hours": 7.5}])

    metrics = reports._calculate_project_metrics([overdue_task, done_task], {}, "p1")
    assert metrics["total_tasks"] == 2
    assert metrics["completed_tasks"] == 1
    assert metrics["overdue_tasks"] == 1
    assert metrics["time_taken_hours"] == 7.5

    reports.timesheets = TimesheetStub(aggregates=[])
    zero_metrics = reports._calculate_project_metrics([overdue_task], {}, "p1")
    assert zero_metrics["time_taken_hours"] == 0.0

    # Failure path for timesheet aggregation
    reports.timesheets = TimesheetStub(fail_on={"aggregate"})
    metrics = reports._calculate_project_metrics([overdue_task], {}, "p1")
    assert metrics["time_taken_hours"] is None

    # branch when timesheets is None
    reports.timesheets = None
    metrics = reports._calculate_project_metrics([overdue_task], {}, "p1")
    assert metrics["time_taken_hours"] is None


def test_safe_round_and_project_name_helpers(reports):
    assert reports._safe_hours("3.2") == 3.2
    assert reports._safe_hours(None) == 0.0
    assert reports._safe_hours("bad") == 0.0
    assert reports._round_hours(3.456) == 3.46

    assert reports._resolve_project_name("") == ""
    reports.projects = SimpleNamespace(
        find_one=lambda *_args, **_kwargs: {"name": "Project X"}
    )
    assert reports._resolve_project_name("p1") == "Project X"
    reports.projects = SimpleNamespace(find_one=lambda *_args, **_kwargs: None)
    assert reports._resolve_project_name("p1") == "p1"
    reports.projects = SimpleNamespace(
        find_one=lambda *_args, **_kwargs: (_ for _ in ()).throw(RuntimeError("boom"))
    )
    assert reports._resolve_project_name("p2") == "p2"


def test_health_and_user_report_success(reports):
    client = reports.app.test_client()
    reports.tasks._documents = [
        {
            "taskId": "t1",
            "ownerId": "user1",
            "assigned_users": ["user2"],
            "datetime_created": "2025-01-01T00:00:00",
        }
    ]
    reports.subtasks._documents = lambda query, _: [
        {"parentTaskId": query["parentTaskId"], "status": "done"}
    ]

    resp = client.get("/health")
    assert resp.status_code == 200

    resp = client.get("/get_user_report/user1")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["count"] == 1
    assert data["tasks"][0]["taskId"] == "t1"


def test_user_report_filters_and_failure(reports, monkeypatch):
    client = reports.app.test_client()

    # configure tasks to record query usage
    storage = {}

    def custom_find(query, projection=None):
        storage["query"] = query
        return [{"taskId": "t1"}]

    reports.tasks.find = custom_find
    reports.subtasks.find = lambda query, projection=None: []

    resp = client.get(
        "/get_user_report/user1",
        query_string={
            "project_id": "proj",
            "start_date": "2025-01-01",
            "end_date": "2025-01-31",
        },
    )
    assert resp.status_code == 200
    assert "$and" in storage["query"]

    # failure branch
    def boom(*_args, **_kwargs):
        raise RuntimeError("failed")

    reports.tasks.find = boom
    resp = client.get("/get_user_report/user1")
    assert resp.status_code == 500


def test_user_report_skips_tasks_without_ids(reports):
    client = reports.app.test_client()
    reports.tasks.find = lambda *_args, **_kwargs: [{"status": "todo"}]
    reports.subtasks.find = lambda *_args, **_kwargs: (_ for _ in ()).throw(AssertionError("should not be called"))
    resp = client.get("/get_user_report/user1")
    assert resp.status_code == 200
    payload = resp.get_json()
    assert payload["subtasks"] == {}


def test_project_report_success_and_failure(reports):
    client = reports.app.test_client()
    reports.projects = SimpleNamespace(
        find_one=lambda filter, projection=None: (
            {"name": "Main"} if filter.get("project_id") == "p1" else None
        )
    )

    reports.tasks.find = lambda query, projection=None: [
        {"status": "todo"},
        {"taskId": "t1", "status": "done"},
        {"taskId": "t2", "status": "in-progress"},
    ]
    reports.subtasks.find = lambda query, projection=None: [
        {"status": "done"}
    ]
    reports.timesheets = TimesheetStub(aggregates=[{"total_hours": 5.0}])

    resp = client.get("/get_project_report/p1")
    assert resp.status_code == 200
    body = resp.get_json()
    assert body["project_name"] == "Main"
    assert body["metrics"]["total_tasks"] == 3

    # error path
    def explode(*_args, **_kwargs):
        raise RuntimeError("kaput")

    reports.tasks.find = explode
    resp = client.get("/get_project_report/p1")
    assert resp.status_code == 500


def test_project_report_legacy_lookup_and_exceptions(reports):
    client = reports.app.test_client()

    class Finder:
        def __init__(self):
            self.calls = []

        def find_one(self, query, projection=None):
            self.calls.append(query)
            if "project_id" in query:
                if query.get("project_id") == "legacy":
                    return None
                raise RuntimeError("lookup failed")
            if "id" in query:
                return {"name": "Legacy Project"}

    reports.projects = Finder()
    reports.timesheets = TimesheetStub(aggregates=[{"total_hours": 1}])
    reports.tasks.find = lambda *_args, **_kwargs: [
        {"taskId": "t1", "status": "done"},
    ]
    reports.subtasks.find = lambda *_args, **_kwargs: []

    resp = client.get("/get_project_report/legacy")
    assert resp.status_code == 200
    assert resp.get_json()["project_name"] == "Legacy Project"

    reports.projects = SimpleNamespace(find_one=lambda *_args, **_kwargs: (_ for _ in ()).throw(RuntimeError("boom")))
    resp = client.get("/get_project_report/err")
    assert resp.status_code == 200  # falls back with no project doc
def test_departments_endpoint(reports):
    client = reports.app.test_client()
    reports.timesheets = TimesheetStub(departments=["Eng", "Ops"])
    resp = client.get("/hours/departments")
    assert resp.status_code == 200

    reports.timesheets = TimesheetStub(fail_on={"distinct"})
    resp = client.get("/hours/departments")
    assert resp.status_code == 500


def test_project_hours_endpoint(reports):
    client = reports.app.test_client()
    reports.timesheets = TimesheetStub(entries=[
        {"user_id": "u1", "project_id": "p1", "hours": 2},
        {"user_id": "u2", "project_id": "p1", "hours": 3.5},
    ])
    reports.projects = SimpleNamespace(find_one=lambda *_: {"name": "Proj"})

    with reports.app.test_request_context("/hours/project/", method="GET"):
        resp, status = reports.get_project_hours("")
        assert status == 400

    reports.timesheets = None
    resp = client.get("/hours/project/p1")
    assert resp.status_code == 500

    reports.timesheets = TimesheetStub(entries=[
        {"user_id": "u1", "project_id": "p1", "hours": 2},
        {"user_id": "u2", "project_id": "p1", "hours": 3.5},
    ])
    resp = client.get("/hours/project/p1")
    assert resp.status_code == 200
    payload = resp.get_json()
    assert payload["total_hours"] == 5.5
    assert payload["user_contributions"][0]["hours"] == 3.5

    reports.timesheets = TimesheetStub(fail_on={"find"})
    resp = client.get("/hours/project/p1")
    assert resp.status_code == 500


def test_department_hours_endpoint(reports):
    client = reports.app.test_client()

    with reports.app.test_request_context("/hours/department/", method="GET"):
        resp, status = reports.get_department_hours("")
        assert status == 400

    reports.timesheets = None
    resp = client.get("/hours/department/Eng")
    assert resp.status_code == 500

    reports.timesheets = TimesheetStub(
        entries=[
            {
                "user_id": "u1",
                "project_id": "p1",
                "hours": 2,
                "department": "Eng",
            },
            {
                "user_id": "u2",
                "project_id": "p2",
                "hours": 3,
                "department": "Eng",
            },
        ]
    )
    reports.projects = SimpleNamespace(
        find_one=lambda filter, projection=None: {"name": f"Name-{filter['project_id']}"}
    )
    resp = client.get("/hours/department/Eng")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["total_hours"] == 5.0
    assert len(data["project_breakdown"]) == 2

    reports.timesheets = TimesheetStub(fail_on={"find"})
    resp = client.get("/hours/department/Eng")
    assert resp.status_code == 500
