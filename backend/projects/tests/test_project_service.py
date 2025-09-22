import pytest
from datetime import datetime, timedelta

from services.project_service import ProjectService
from models.project import ProjectCreate, ProjectUpdate, ProjectMember, ProjectMemberUpdate


def make_service(app):
    # Instantiate under an application context so get_db() resolves
    with app.app_context():
        return ProjectService()


def test_service_create_and_get(app_with_mock_db):
    svc = make_service(app_with_mock_db)
    payload = ProjectCreate(
        name="Svc Create",
        description="From unit test",
        status="active",
        members=[ProjectMember(user_id=10001, user_name="Alpha", role="staff")],
    )
    proj = svc.create_project(payload, owner_id=20001, owner_name="Mgr One")
    assert proj.project_id.startswith("PRJ-")
    # owner can access
    fetched = svc.get_project_by_id(proj.project_id, user_id=20001, user_role="manager")
    assert fetched is not None
    assert fetched.name == "Svc Create"
    # non-member staff cannot access
    denied = svc.get_project_by_id(proj.project_id, user_id=10005, user_role="staff")
    assert denied is None
    # hr can access
    hr_view = svc.get_project_by_id(proj.project_id, user_id=30001, user_role="hr")
    assert hr_view is not None


def test_service_update_rules_and_fields(app_with_mock_db):
    svc = make_service(app_with_mock_db)
    proj = svc.create_project(
        ProjectCreate(
            name="To Update",
            description="Init",
            status="active",
            members=[],
        ),
        owner_id=20001,
        owner_name="Mgr One",
    )
    # manager-owner can update
    updated = svc.update_project(
        proj.project_id,
        ProjectUpdate(name="Updated Name", status="on_hold"),
        user_id=20001,
        user_role="manager",
    )
    assert updated is not None
    assert updated.name == "Updated Name"
    assert updated.status == "on_hold"

    # different manager cannot update (no access)
    denied = svc.update_project(
        proj.project_id,
        ProjectUpdate(name="Hacker"),
        user_id=20002,
        user_role="manager",
    )
    assert denied is None

    # hr can update
    updated_hr = svc.update_project(
        proj.project_id,
        ProjectUpdate(description="HR Edit"),
        user_id=30001,
        user_role="hr",
    )
    assert updated_hr is not None
    assert updated_hr.description == "HR Edit"


def test_member_add_remove_and_duplicates(app_with_mock_db):
    svc = make_service(app_with_mock_db)
    proj = svc.create_project(
        ProjectCreate(
            name="Members",
            description="Test members",
            status="active",
            members=[ProjectMember(user_id=10001, user_name="A", role="staff")],
        ),
        owner_id=20001,
        owner_name="Mgr One",
    )
    # add a new member and a duplicate (duplicate should be ignored)
    after_add = svc.update_project_members(
        proj.project_id,
        ProjectMemberUpdate(
            action="add",
            members=[
                ProjectMember(user_id=10002, user_name="B", role="staff"),
                ProjectMember(user_id=10001, user_name="A", role="staff"),
            ],
        ),
        user_id=20001,
        user_role="manager",
    )
    assert after_add is not None
    assert any(m.user_id == 10002 for m in after_add.members)
    # remove a member
    after_remove = svc.update_project_members(
        proj.project_id,
        ProjectMemberUpdate(action="remove", user_ids=[10002]),
        user_id=20001,
        user_role="manager",
    )
    assert after_remove is not None
    assert not any(m.user_id == 10002 for m in after_remove.members)


def test_delete_and_cleanup_and_restore(app_with_mock_db):
    svc = make_service(app_with_mock_db)
    proj = svc.create_project(
        ProjectCreate(name="To Delete", description="x", status="active", members=[]),
        owner_id=20001,
        owner_name="Mgr One",
    )
    # owner delete
    ok = svc.delete_project(proj.project_id, user_id=20001, user_role="manager")
    assert ok is True
    deleted = svc.get_project_by_id(proj.project_id, user_id=20001, user_role="manager")
    # deleted projects are hidden unless include_deleted used at list layer; here get returns access-check so allow hr to read for restore
    assert deleted is None

    # restore as HR
    restored = svc.restore_project(proj.project_id, user_id=30001, user_role="hr")
    assert restored is not None
    assert restored.deleted is False

    # soft delete again, then make it expired and run cleanup_expired_projects
    ok = svc.delete_project(proj.project_id, user_id=20001, user_role="manager")
    assert ok is True
    db = svc.collection.database
    db["projects"].update_one(
        {"project_id": proj.project_id},
        {
            "$set": {
                "deletion_date": datetime.utcnow() - timedelta(days=40),
                "permanent_deletion_date": datetime.utcnow() - timedelta(days=5),
            }
        },
    )
    removed_count = svc.cleanup_expired_projects()
    assert removed_count >= 1
    assert svc.collection.find_one({"project_id": proj.project_id}) is None