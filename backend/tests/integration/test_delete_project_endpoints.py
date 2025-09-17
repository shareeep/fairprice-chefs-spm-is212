import pytest

from backend.tests.conftest import make_auth_headers  # type: ignore


@pytest.mark.asyncio
async def test_delete_project_success_owner_then_list(client):
    # Owner deletes their own project
    headers = make_auth_headers(user_id="user_owner")
    resp = await client.delete("/api/v1/projects/proj_1", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["message"] == "Project deleted successfully"
    assert data["project_id"] == "proj_1"
    assert data["deleted_at"] is not None
    assert data["permanent_deletion_date"] is not None

    # After deletion, listing for owner should not include proj_1
    list_resp = await client.get("/api/v1/projects", headers=headers)
    assert list_resp.status_code == 200
    listed = list_resp.json()
    ids = [p["id"] for p in listed["projects"]]
    assert "proj_1" not in ids


@pytest.mark.asyncio
async def test_delete_project_forbidden_not_owner(client):
    # user_member is NOT owner of proj_1
    headers = make_auth_headers(user_id="user_member")
    resp = await client.delete("/api/v1/projects/proj_1", headers=headers)
    assert resp.status_code == 403
    assert "permission" in resp.json()["detail"].lower()


@pytest.mark.asyncio
async def test_delete_project_not_found(client):
    headers = make_auth_headers(user_id="user_owner")
    resp = await client.delete("/api/v1/projects/does_not_exist", headers=headers)
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Project not found"


@pytest.mark.asyncio
async def test_delete_project_already_deleted_returns_conflict(client):
    # proj_3 is already soft-deleted in seed data
    headers = make_auth_headers(user_id="user_owner")
    resp = await client.delete("/api/v1/projects/proj_3", headers=headers)
    assert resp.status_code == 409
    assert "already deleted" in resp.json()["detail"].lower()