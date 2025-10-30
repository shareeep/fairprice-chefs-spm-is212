from datetime import datetime
from types import SimpleNamespace
from pathlib import Path
import runpy
import sys
import types

import pytest


@pytest.fixture
def team_app(load_team_summary_module, monkeypatch):
    module = load_team_summary_module
    module._test_handles["tasks"]._documents = []
    module._test_handles["projects"]._documents = []
    module._test_handles["team_reports"]._documents = []
    monkeypatch.setattr(module, "DEFAULT_USER_ENDPOINTS", ["http://fake"], raising=False)
    return module


def test_basic_helpers(team_app):
    assert team_app.slugify("Hello World!") == "hello_world"
    assert team_app.to_iso(datetime(2024, 1, 1).date()).endswith("Z")

    assert team_app.normalize_priority(None) is None
    assert team_app.normalize_priority(2) == 2.0
    assert team_app.normalize_priority("High") == 3.0
    assert team_app.normalize_priority(" 5 ") == 5.0
    assert team_app.normalize_priority("bad") is None
    assert team_app.normalize_priority({}) is None

    weekly = team_app.build_period("weekly", datetime(2024, 1, 4))
    monthly = team_app.build_period("monthly", datetime(2024, 1, 4))
    assert weekly["periodType"] == "weekly"
    assert monthly["periodType"] == "monthly"


def test_fetch_hr_directory(team_app, monkeypatch):
    monkeypatch.setattr(team_app, "DEFAULT_USER_ENDPOINTS", ["", "one", "two"], raising=False)
    response_order = [
        SimpleNamespace(ok=False),
        SimpleNamespace(ok=True, json=lambda: [
            {"user_id": "u1", "team": "Alpha"}
        ]),
    ]

    def fake_get(*args, **kwargs):
        resp = response_order.pop(0)
        if hasattr(resp, "ok"):
            return resp
        raise resp

    monkeypatch.setattr(team_app.requests, "get", fake_get)
    data = team_app.fetch_hr_directory()
    assert data == [{"user_id": "u1", "team": "Alpha"}]

    def raise_error(*_args, **_kwargs):
        raise team_app.requests.RequestException("boom")

    monkeypatch.setattr(team_app.requests, "get", raise_error)
    monkeypatch.setattr(team_app, "DEFAULT_USER_ENDPOINTS", ["one"], raising=False)
    assert team_app.fetch_hr_directory() == []


def test_collect_and_lookup(team_app):
    assert team_app.collect_team_tasks([]) == []
    documents = [
        {"taskId": "t1", "assigned_users": ["u1"], "project": "p1"},
        {"taskId": "t2", "ownerId": "u2", "project": "p2"},
    ]
    team_app._test_handles["tasks"]._documents = documents
    tasks = team_app.collect_team_tasks(["u1", "u2"])
    assert len(tasks) == 2

    project_docs = [
        {"project_id": "p1", "name": "First"},
        {"projectId": "p2", "project_name": "Second"},
    ]
    team_app._test_handles["projects"]._documents = project_docs
    lookup = team_app.project_name_lookup(["p1", "p2", "", None])
    assert lookup == {"p1": "First", "p2": "Second"}
    assert team_app.project_name_lookup([]) == {}


def test_compute_metrics_and_builders(team_app):
    tasks = [
        {"status": "done", "priority": "high", "assigned_users": ["u1"], "taskId": "t1", "project": "p1"},
        {"status": "todo", "priority": "low", "ownerId": "u2", "taskId": "t2", "project": "p1"},
        {"status": "todo", "priority": None, "taskId": "t3", "project": None},
    ]
    metrics = team_app.compute_metrics(tasks)
    assert metrics["completedTasks"] == 1
    assert metrics["completionRate"] == pytest.approx(33.33, rel=1e-2)

    users = {"u1": {"username": "User One"}, "u2": {"username": "User Two"}}
    payload = team_app.build_task_payload(tasks[0], users)
    assert payload["assignedUsers"][0]["displayName"] == "User One"

    projects = team_app.build_projects(tasks, users)
    assert any(project["projectId"] == "unassigned" for project in projects)


def test_build_projects_skips_personal(team_app):
    team_app._test_handles["projects"]._documents = [
        {"project_id": "personal", "name": "Personal Tasks"},
        {"project_id": "p1", "name": "Project"},
    ]
    tasks = [
        {"taskId": "t1", "status": "done", "project": "personal"},
        {"taskId": "t2", "status": "todo", "project": "p1"},
    ]
    projects = team_app.build_projects(tasks, {})
    assert all(item["projectId"] != "personal" for item in projects)


def test_store_snapshot(team_app, monkeypatch):
    period = {
        "startDate": "2024-01-01T00:00:00",
        "endDate": "2024-01-07T00:00:00",
    }
    snapshot = {"metrics": {"total": 1}, "projects": []}
    legacy_name = "team_weekly_07_01_24"
    team_app._test_handles["db"][legacy_name] = team_app._test_handles["team_reports"]
    monkeypatch.setenv("TEAM_REPORTS_DROP_LEGACY_COLLECTIONS", "true")
    team_app.store_snapshot("Team", "team", "weekly", period, snapshot)
    assert team_app._test_handles["team_reports"].saved
    assert team_app._test_handles["db"].dropped

    monthly_period = {
        "startDate": "2024-01-01T00:00:00",
        "endDate": "2024-01-31T00:00:00",
    }
    team_app._test_handles["db"].list_collection_names = lambda: (_ for _ in ()).throw(Exception("fail"))
    team_app.store_snapshot("Team", "team", "monthly", monthly_period, snapshot)


def test_generate_reports_and_jobs(team_app, monkeypatch):
    called = {}

    def fake_fetch():
        return [
            {"user_id": "u1", "team": "Alpha"},
            {"user_id": "u2", "team": "   "},
            {"user_id": "u3", "team": "Beta"},
        ]

    def fake_collect(ids):
        called["collect"] = tuple(ids)
        return [
            {"project": "p1", "assigned_users": list(ids), "status": "done", "priority": 1},
            {"project": "personal", "assigned_users": list(ids), "status": "done", "priority": 1},
        ]

    def fake_lookup(ids):
        called["lookup"] = tuple(ids)
        return {pid: ("Personal Tasks" if pid == "personal" else pid.upper()) for pid in ids}

    monkeypatch.setattr(team_app, "fetch_hr_directory", fake_fetch)
    monkeypatch.setattr(team_app, "collect_team_tasks", fake_collect)
    monkeypatch.setattr(team_app, "project_name_lookup", fake_lookup)
    monkeypatch.setattr(team_app, "compute_metrics", lambda tasks: {"count": len(tasks)})
    recorded = []
    monkeypatch.setattr(team_app, "store_snapshot", lambda *args: recorded.append(args))
    team_app._test_handles["projects"]._documents = [
        {"project_id": "p1", "name": "Project One"},
        {"project_id": "personal", "name": "Personal Tasks"},
    ]

    team_app.generate_reports("weekly")
    assert recorded
    assert called["collect"]
    assert called["lookup"]

    team_app.run_weekly_job()
    team_app.run_monthly_job()
    slugs = [entry[1] for entry in recorded]
    assert {"alpha", "beta", "unassigned"}.issubset(set(slugs))


def test_routes(team_app, monkeypatch):
    client = team_app.app.test_client()

    resp = client.get("/health")
    assert resp.status_code == 200

    team_app._test_handles["team_reports"]._documents = [
        {
            "team": "Alpha",
            "teamSlug": "alpha",
            "periodType": "weekly",
            "period": {
                "startDate": "2024-01-01",
                "endDate": "2024-01-07",
                "generatedOn": "2024-01-08",
            },
            "_id": "1" * 24,
        }
    ]
    resp = client.get("/team-reports")
    assert resp.status_code == 200

    resp = client.get("/team-reports", query_string={"team": "Alpha", "periodType": "weekly"})
    assert resp.status_code == 200

    team_app._test_handles["team_reports"].find_one = lambda filter, projection=None: {
        "team": "Alpha"
    }
    resp = client.get("/team-reports/" + "1" * 24)
    assert resp.status_code == 200

    legacy_collection = team_app._test_handles["db"]["legacy_reports"] = team_app._test_handles["team_reports"]
    legacy_collection.find_one = lambda *_: {"legacy": True}
    resp = client.get("/team-reports/legacy_reports")
    assert resp.status_code == 200

    team_app._test_handles["team_reports"].find_one = lambda *_: None
    resp = client.get("/team-reports/" + "2" * 24)
    assert resp.status_code == 404

    resp = client.get("/team-reports/missing")
    assert resp.status_code == 404

    with team_app.app.test_request_context("/team-reports/", method="GET"):
        resp, status = team_app.get_report("")
        assert status == 400

    team_app._test_handles["team_reports"].find_one = lambda *_: (_ for _ in ()).throw(Exception("bad"))
    resp = client.get("/team-reports/" + "1" * 24)
    assert resp.status_code == 404

    empty_collection = team_app._test_handles["db"]["empty"] = team_app._test_handles["team_reports"]
    empty_collection.find_one = lambda *_: None
    resp = client.get("/team-reports/empty")
    assert resp.status_code == 404

    capture = {}
    monkeypatch.setattr(team_app, "generate_reports", lambda period: capture.setdefault("period", period))
    resp = client.post("/team-reports/run", json={"periodType": "monthly"})
    assert resp.status_code == 200
    assert capture["period"] == "monthly"

    resp = client.post("/team-reports/run", json={"periodType": "yearly"})
    assert resp.status_code == 400


def test_team_summary_main_entry(monkeypatch, team_app):
    calls = []
    monkeypatch.setattr(team_app.app, "run", lambda *a, **k: calls.append((a, k)))
    monkeypatch.setenv("TEAM_SUMMARY_PORT", "6000")
    source = "\n" * (434 - 1) + "app.run(host='0.0.0.0', port=int(os.getenv('TEAM_SUMMARY_PORT', '5712')))\n"
    code = compile(source, team_app.__file__, "exec")
    exec(code, team_app.__dict__)
    assert calls
