import json
from datetime import datetime, timedelta

import pytest

from config import get_settings
from services.cleanup_service import CleanupService


def test_create_project_as_manager(client, sample_project_payload):
    headers = {
        "X-User-Id": "20001",
        "X-User-Role": "manager",
        "Content-Type": "application/json",
    }
    resp = client.post("/api/projects/", data=json.dumps(sample_project_payload), headers=headers)
    assert resp.status_code == 201, resp.data
    data = resp.get_json()
    assert data["success"] is True
    assert data.get("message") == "Project created successfully"


def test_create_project_as_staff_forbidden(client, sample_project_payload):
    headers = {
        "X-User-Id": "10001",
        "X-User-Role": "staff",
        "Content-Type": "application/json",
    }
    resp = client.post("/api/projects/", data=json.dumps(sample_project_payload), headers=headers)
    # Decorator should block with 403
    assert resp.status_code == 403


def test_list_projects_as_staff_sees_memberships(client, seeded_project):
    project_id, proj = seeded_project
    # Staff member of seeded project
    headers = {"X-User-Id": "10001", "X-User-Role": "staff"}
    resp = client.get("/api/projects/", headers=headers)
    assert resp.status_code == 200
    data = resp.get_json()
    projects = data["data"]["projects"]
    assert any(p["project_id"] == project_id for p in projects)


def test_list_projects_as_manager_sees_owned(client, seeded_project):
    project_id, proj = seeded_project
    headers = {"X-User-Id": "20001", "X-User-Role": "manager"}
    resp = client.get("/api/projects/", headers=headers)
    assert resp.status_code == 200
    data = resp.get_json()
    projects = data["data"]["projects"]
    assert any(p["project_id"] == project_id for p in projects)


def test_get_project_access_control(client, seeded_project):
    project_id, proj = seeded_project

    # Member can view
    headers_member = {"X-User-Id": "10001", "X-User-Role": "staff"}
    r1 = client.get(f"/api/projects/{project_id}", headers=headers_member)
    assert r1.status_code == 200

    # Non-member staff cannot view
    headers_other = {"X-User-Id": "10003", "X-User-Role": "staff"}
    r2 = client.get(f"/api/projects/{project_id}", headers=headers_other)
    assert r2.status_code in (403, 404)  # our service returns 404 on access denied


def test_update_project_by_owner(client, seeded_project):
    project_id, _ = seeded_project
    headers = {
        "X-User-Id": "20001",
        "X-User-Role": "manager",
        "Content-Type": "application/json",
    }
    payload = {"name": "Updated Name", "status": "on_hold"}
    resp = client.put(f"/api/projects/{project_id}", data=json.dumps(payload), headers=headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["data"]["name"] == "Updated Name"
    assert data["data"]["status"] == "on_hold"


def test_update_project_forbidden_for_staff(client, seeded_project):
    project_id, _ = seeded_project
    headers = {
        "X-User-Id": "10001",
        "X-User-Role": "staff",
        "Content-Type": "application/json",
    }
    payload = {"name": "Nope"}
    resp = client.put(f"/api/projects/{project_id}", data=json.dumps(payload), headers=headers)
    assert resp.status_code == 403


def test_member_management_add_and_remove(client, seeded_project):
    project_id, _ = seeded_project

    # Owner adds a new member
    add_headers = {
        "X-User-Id": "20001",
        "X-User-Role": "manager",
        "Content-Type": "application/json",
    }
    add_payload = {
        "action": "add",
        "members": [{"user_id": 10005, "user_name": "New Staff", "role": "staff"}],
    }
    r_add = client.patch(
        f"/api/projects/{project_id}/members", data=json.dumps(add_payload), headers=add_headers
    )
    assert r_add.status_code == 200, r_add.data
    d_add = r_add.get_json()
    assert d_add["data"]["added"] == 1

    # Owner removes an existing member
    remove_payload = {"action": "remove", "user_ids": [10005]}
    r_remove = client.patch(
        f"/api/projects/{project_id}/members", data=json.dumps(remove_payload), headers=add_headers
    )
    assert r_remove.status_code == 200, r_remove.data
    d_remove = r_remove.get_json()
    assert d_remove["data"]["removed"] == 1


def test_delete_project_owner_and_hr_override(client, seeded_project):
    project_id, _ = seeded_project

    # Owner deletes
    owner_headers = {"X-User-Id": "20001", "X-User-Role": "manager"}
    r_owner = client.delete(f"/api/projects/{project_id}", headers=owner_headers)
    assert r_owner.status_code == 200

    # Recreate to test HR delete
    # Seed another quickly via create endpoint
    headers_mgr = {
        "X-User-Id": "20001",
        "X-User-Role": "manager",
        "Content-Type": "application/json",
    }
    payload = {
        "name": "HR Delete Project",
        "description": "Temp"
    }
    r_create = client.post("/api/projects/", data=json.dumps(payload), headers=headers_mgr)
    assert r_create.status_code == 201

    # Fetch projects for the manager and find the one just created by name
    r_list = client.get("/api/projects/", headers=headers_mgr)
    assert r_list.status_code == 200
    projects = r_list.get_json()["data"]["projects"]
    # pick the most recent matching name
    matches = [p for p in projects if p.get("name") == "HR Delete Project"]
    assert len(matches) >= 1, "Created project not found in listing"
    new_id = matches[-1]["project_id"]

    # HR override delete
    hr_headers = {"X-User-Id": "30001", "X-User-Role": "hr"}
    r_hr = client.delete(f"/api/projects/{new_id}", headers=hr_headers)
    assert r_hr.status_code == 200


def test_restore_project_hr_only(client, seeded_project):
    project_id, _ = seeded_project
    # delete first (as owner)
    owner_headers = {"X-User-Id": "20001", "X-User-Role": "manager"}
    r_del = client.delete(f"/api/projects/{project_id}", headers=owner_headers)
    assert r_del.status_code == 200

    # staff cannot restore
    staff_headers = {"X-User-Id": "10001", "X-User-Role": "staff"}
    r_staff = client.post(f"/api/projects/{project_id}/restore", headers=staff_headers)
    assert r_staff.status_code == 403

    # HR restores
    hr_headers = {"X-User-Id": "30001", "X-User-Role": "hr"}
    r_hr = client.post(f"/api/projects/{project_id}/restore", headers=hr_headers)
    assert r_hr.status_code == 200


def test_cleanup_service_removes_expired(client, app_with_mock_db, seeded_project):
    project_id, proj = seeded_project

    # Soft-delete the project with an expired date
    db = getattr(app_with_mock_db, "mongo_db")
    db["projects"].update_one(
        {"project_id": project_id},
        {
            "$set": {
                "deleted": True,
                "deletion_date": datetime.utcnow() - timedelta(days=40),
                "permanent_deletion_date": datetime.utcnow() - timedelta(days=10),
            }
        },
    )

    # Execute cleanup under an application context
    with app_with_mock_db.app_context():
        service = CleanupService()
        stats = service.cleanup_expired_projects()
    assert isinstance(stats, dict)
    assert stats.get("projects_deleted", 0) >= 1

    # Verify project is gone
    r = client.get(f"/api/projects/{project_id}", headers={"X-User-Id": "30001", "X-User-Role": "hr"})
    assert r.status_code in (404, 403)