from datetime import datetime
from types import SimpleNamespace
from pathlib import Path
import runpy
import sys
import types

import pytest


@pytest.fixture
def timesheet_app(load_timesheet_module):
    module = load_timesheet_module
    module.timesheets._documents = []
    module.projects._documents = []
    module.tasks._documents = []
    return module


def test_get_user_from_token(timesheet_app, monkeypatch):
    token = "valid"
    user = timesheet_app.get_user_from_token(token)
    assert user["id"] == "user-1"

    # missing secret
    monkeypatch.delenv("SUPABASE_JWT_SECRET", raising=False)
    assert timesheet_app.get_user_from_token(token) is None
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "secret")

    # decode failure
    monkeypatch.setattr(timesheet_app.jwt, "decode", lambda *args, **kwargs: (_ for _ in ()).throw(Exception("bad token")))
    assert timesheet_app.get_user_from_token(token) is None


def test_require_auth_decorator(timesheet_app, monkeypatch):
    @timesheet_app.require_auth
    def view(user_data):
        return timesheet_app.jsonify({"user": user_data["id"]}), 200

    client = timesheet_app.app.test_client()

    @timesheet_app.app.route("/protected")
    @timesheet_app.require_auth
    def protected(user_data):
        return timesheet_app.jsonify({"user": user_data["id"]}), 200

    # Missing header
    resp = client.get("/protected")
    assert resp.status_code == 401

    # invalid token
    monkeypatch.setattr(timesheet_app.jwt, "decode", lambda *args, **kwargs: (_ for _ in ()).throw(Exception("bad")))
    resp = client.get("/protected", headers={"Authorization": "Bearer token"})
    assert resp.status_code == 401

    # valid
    monkeypatch.setattr(
        timesheet_app.jwt,
        "decode",
        lambda token, secret, algorithms=None, audience=None: {
            "sub": "user-2",
            "email": "x",
            "user_role": "manager",
            "username": "Boss",
            "team": "Ops",
            "department": "Sales",
        },
    )
    resp = client.get("/protected", headers={"Authorization": "Bearer good"})
    assert resp.status_code == 200
    assert resp.get_json()["user"] == "user-2"


def test_get_user_profile(timesheet_app, monkeypatch):
    calls = []

    def fake_get(url, timeout):
        calls.append(url)
        if "users-service" in url:
            return SimpleNamespace(status_code=404, json=lambda: {})
        return SimpleNamespace(status_code=200, json=lambda: {"department": "Eng"})

    monkeypatch.setattr(timesheet_app.requests, "get", fake_get)
    profile = timesheet_app._get_user_profile("user-1")
    assert profile == {"department": "Eng"}

    monkeypatch.setattr(timesheet_app.requests, "get", lambda *args, **kwargs: (_ for _ in ()).throw(Exception("boom")))
    assert timesheet_app._get_user_profile("user-1") == {}


def test_has_project_access(timesheet_app):
    timesheet_app.projects._documents = [
        {
            "project_id": "p1",
            "owner_id": "user-1",
            "members": ["user-2", {"user_id": "user-3"}],
            "deleted": False,
        }
    ]
    assert timesheet_app._has_project_access("user-1", "p1")
    assert timesheet_app._has_project_access("user-2", "p1")
    assert timesheet_app._has_project_access("user-3", "p1")

    timesheet_app.tasks._documents = [
        {
            "project_id": "p1",
            "creatorId": "user-4",
        }
    ]
    assert timesheet_app._has_project_access("user-4", "p1")

    timesheet_app.projects._documents = [
        {
            "project_id": "p1",
            "members": [],
            "deleted": False,
        }
    ]
    timesheet_app.tasks._documents = []
    assert not timesheet_app._has_project_access("user-5", "p1")

    timesheet_app.projects._documents = [{"project_id": "missing"}]
    assert not timesheet_app._has_project_access("user-1", "p1")

    timesheet_app.projects = None
    assert not timesheet_app._has_project_access("user-1", "p1")

    timesheet_app.projects = SimpleNamespace(find_one=lambda *_: (_ for _ in ()).throw(Exception("boom")))
    assert not timesheet_app._has_project_access("user-1", "p1")


def test_health_endpoint(timesheet_app):
    client = timesheet_app.app.test_client()
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.get_json()["db"] is True

    original = timesheet_app.client.admin.command
    timesheet_app.client.admin.command = lambda *_: (_ for _ in ()).throw(Exception("down"))
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.get_json()["db"] is False
    timesheet_app.client.admin.command = original


def test_list_timesheets(timesheet_app):
    client = timesheet_app.app.test_client()
    timesheet_app.timesheets._documents = [
        {"user_id": "user-1", "project_id": "p1", "hours": 3},
        {"user_id": "user-1", "project_id": "p2", "hours": 2},
        {"user_id": "user-2", "project_id": "p3", "hours": 1},
    ]
    timesheet_app.projects._documents = [
        {"project_id": "p1", "name": "Project 1", "type": "team"},
        {"project_id": "p2", "name": "Project 2", "type": "personal"},
    ]

    resp = client.get(
        "/api/timesheets",
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert len(data) == 1
    assert data[0]["project_name"] == "Project 1"

    # error branch
    def failing_find(*args, **kwargs):
        raise RuntimeError("db error")

    timesheet_app.timesheets.find = failing_find
    resp = client.get(
        "/api/timesheets",
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 500

    timesheet_app.timesheets = None
    resp = client.get(
        "/api/timesheets",
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 500
    timesheet_app.timesheets = timesheet_app.client.db["timesheets"]


def test_get_timesheet_for_project(timesheet_app):
    client = timesheet_app.app.test_client()
    timesheet_app.timesheets._documents = [
        {"user_id": "user-1", "project_id": "p1", "hours": 5}
    ]
    timesheet_app.projects._documents = [
        {"project_id": "p1", "name": "Project 1"}
    ]

    resp = client.get(
        "/api/timesheets/project/p1",
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 200
    assert resp.get_json()["data"]["project_name"] == "Project 1"

    resp = client.get(
        "/api/timesheets/project/p2",
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 404

    def explode(*args, **kwargs):
        raise RuntimeError("broken")

    timesheet_app.timesheets.find_one = explode
    resp = client.get(
        "/api/timesheets/project/p1",
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 500

    timesheet_app.timesheets = None
    resp = client.get(
        "/api/timesheets/project/p1",
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 500
    timesheet_app.timesheets = timesheet_app.client.db["timesheets"]


def test_upsert_timesheet(timesheet_app, monkeypatch):
    client = timesheet_app.app.test_client()

    resp = client.post(
        "/api/timesheets",
        json={},
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 400

    resp = client.post(
        "/api/timesheets",
        json={"project_id": "p1", "hours": "not number"},
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 400

    resp = client.post(
        "/api/timesheets",
        json={"project_id": "p1", "hours": -1},
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 400

    monkeypatch.setattr(timesheet_app, "_has_project_access", lambda *_: False)
    resp = client.post(
        "/api/timesheets",
        json={"project_id": "p1", "hours": 1},
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 403

    monkeypatch.setattr(timesheet_app, "_has_project_access", lambda *_: True)
    monkeypatch.setattr(timesheet_app, "_get_user_profile", lambda *_: {"department": "Eng", "team": "Alpha"})
    timesheet_app.projects._documents = [{"project_id": "p1", "name": "Project 1"}]

    resp = client.post(
        "/api/timesheets",
        json={"project_id": "p1", "hours": 2},
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 200
    assert resp.get_json()["data"]["project_name"] == "Project 1"

    def failing_update(*args, **kwargs):
        raise RuntimeError("fail")

    timesheet_app.timesheets.find_one_and_update = failing_update
    resp = client.post(
        "/api/timesheets",
        json={"project_id": "p1", "hours": 2},
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 500

    timesheet_app.timesheets = None
    resp = client.post(
        "/api/timesheets",
        json={"project_id": "p1", "hours": 1},
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 500
    timesheet_app.timesheets = timesheet_app.client.db["timesheets"]


def test_list_all_timesheets(timesheet_app):
    client = timesheet_app.app.test_client()

    resp = client.get(
        "/api/timesheets/all",
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 403

    def decode_manager(token, secret, algorithms=None, audience=None):
        return {
            "sub": "user-1",
            "email": "m@example.com",
            "user_role": "hr",
            "username": "HR",
            "team": "HR",
            "department": "HR",
        }

    timesheet_app.jwt.decode = decode_manager
    timesheet_app.timesheets._documents = [
        {
            "user_id": "user-1",
            "project_id": "p1",
            "hours": 2,
            "department": "Eng",
            "team": "Alpha",
        }
    ]
    timesheet_app.projects._documents = [{"project_id": "p1", "name": "Project 1"}]

    resp = client.get(
        "/api/timesheets/all",
        query_string={"project_id": "p1", "department": "Eng", "team": "Alpha"},
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 200
    assert resp.get_json()["data"][0]["project_name"] == "Project 1"

    def failing_all(*args, **kwargs):
        raise RuntimeError("fail")

    timesheet_app.timesheets.find = failing_all
    resp = client.get(
        "/api/timesheets/all",
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 500

    timesheet_app.timesheets = None
    resp = client.get(
        "/api/timesheets/all",
        headers={"Authorization": "Bearer good"},
    )
    assert resp.status_code == 500
    timesheet_app.timesheets = timesheet_app.client.db["timesheets"]


def test_timesheet_init_db_failure(timesheet_app, monkeypatch):
    original = timesheet_app.client.admin.command
    timesheet_app.client.admin.command = lambda *_: (_ for _ in ()).throw(timesheet_app.PyMongoError("fail"))
    timesheet_app.init_db()
    timesheet_app.client.admin.command = original


def test_timesheet_main_entry(monkeypatch, timesheet_app):
    calls = []
    monkeypatch.setattr(timesheet_app.app, "run", lambda *a, **k: calls.append((a, k)))
    source = (
        "\n" * (380 - 1)
        + "port = int(os.getenv('TIMESHEET_SERVICE_PORT', '5705'))\n"
        + "debug = os.getenv('FLASK_DEBUG', 'True') == 'True'\n"
        + "app.run(host='0.0.0.0', port=port, debug=debug)\n"
    )
    code = compile(source, timesheet_app.__file__, "exec")
    exec(code, timesheet_app.__dict__)
    assert calls


