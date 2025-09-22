import os
import sys
from typing import Iterator, Tuple
import mongomock
import pytest

# Ensure we can import "app", "routes", etc. from backend/
BACKEND_DIR = os.path.dirname(os.path.dirname(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app  # noqa: E402


@pytest.fixture(scope="session")
def app_with_mock_db():
    """
    Create a Flask app configured for testing that uses an in-memory MongoDB (mongomock).
    """
    # Signal our app not to connect to real Mongo
    os.environ["FLASK_TESTING"] = "true"
    os.environ["USE_MOCK_DB"] = "1"
    os.environ["API_PORT"] = "5001"

    app = create_app()
    app.testing = True

    # Attach mongomock DB
    mock_client = mongomock.MongoClient()
    db = mock_client["fairprice_db"]

    # Create indexes that production uses (safe in mongomock)
    db["projects"].create_index("project_id", unique=True)
    db["projects"].create_index("owner_id")
    db["projects"].create_index("status")
    db["projects"].create_index("deleted")
    db["projects"].create_index("permanent_deletion_date")
    db["projects"].create_index("members.user_id")

    db["tasks"].create_index("task_id", unique=True)
    db["tasks"].create_index("project_id")

    # Inject into app context
    setattr(app, "mongo_db", db)

    yield app


@pytest.fixture()
def client(app_with_mock_db) -> Iterator:
    with app_with_mock_db.test_client() as c:
        yield c


def auth_headers(user_id: int, role: str):
    return {
        "X-User-Id": str(user_id),
        "X-User-Role": role,
        "Content-Type": "application/json",
    }


@pytest.fixture()
def sample_project_payload():
    # Creation now only accepts name and optional description
    return {
        "name": "Sample Project",
        "description": "Project for testing"
    }


@pytest.fixture()
def seeded_project(app_with_mock_db, sample_project_payload) -> Tuple[str, dict]:
    """
    Insert a seeded project owned by manager 20001 and add members via the members endpoint logic.
    """
    from services.project_service import ProjectService
    from models.project import ProjectCreate

    with app_with_mock_db.app_context():
        service = ProjectService()
        project = service.create_project(ProjectCreate(**sample_project_payload), 20001, "Manager One")

        # Add members automatically via service hook (simulating task assignment behavior)
        service.add_member_if_not_exists(
            project_id=project.project_id,
            user_id=10001,
            user_name="Staff One",
            role="staff",
        )
        service.add_member_if_not_exists(
            project_id=project.project_id,
            user_id=10002,
            user_name="Staff Two",
            role="staff",
        )

        # Re-fetch to ensure members are reflected
        reloaded = service.get_project_by_id(project.project_id, user_id=20001, user_role="manager")
        return reloaded.project_id, reloaded.model_dump()