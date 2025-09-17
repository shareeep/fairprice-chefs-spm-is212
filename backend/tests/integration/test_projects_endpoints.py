import pytest

from backend.tests.conftest import make_auth_headers  # type: ignore


@pytest.mark.asyncio
async def test_list_projects_owner(client):
    headers = make_auth_headers(user_id="user_owner")
    resp = await client.get("/api/v1/projects", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 1
    ids = [p["id"] for p in data["projects"]]
    assert set(ids) == {"proj_1"}
    # is_owner should be true for owned project
    assert data["projects"][0]["is_owner"] is True


@pytest.mark.asyncio
async def test_list_projects_member(client):
    headers = make_auth_headers(user_id="user_member")
    resp = await client.get("/api/v1/projects", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 2
    ids = {p["id"] for p in data["projects"]}
    assert ids == {"proj_1", "proj_2"}
    # For proj_2 (owned by user_other), is_owner should be False
    proj2 = next(p for p in data["projects"] if p["id"] == "proj_2")
    assert proj2["is_owner"] is False


@pytest.mark.asyncio
async def test_list_projects_stranger(client):
    headers = make_auth_headers(user_id="user_stranger")
    resp = await client.get("/api/v1/projects", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0
    assert data["projects"] == []