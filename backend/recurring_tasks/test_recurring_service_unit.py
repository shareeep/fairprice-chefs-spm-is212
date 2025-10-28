import os
import re
import sys
from datetime import datetime, timedelta
from typing import Any, Dict, List, Tuple

import pytest

# Ensure the 'backend' directory is on sys.path so we can import recurring_tasks.*
# Current file is backend/recurring_tasks/test_recurring_service_unit.py
# We want to add backend/ to sys.path to allow: from recurring_tasks import recurring_service as rs
CURRENT_DIR = os.path.dirname(__file__)
BACKEND_DIR = os.path.abspath(os.path.join(CURRENT_DIR, ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from recurring_tasks import recurring_service as rs  # noqa: E402


# -----------------------------
# Test helpers and test doubles
# -----------------------------
class DummyInsertResult:
    def __init__(self, inserted_id: Any):
        self.inserted_id = inserted_id


class DummyTasksCollection:
    def __init__(self):
        self.inserted_docs: List[Dict[str, Any]] = []

    def insert_one(self, doc: Dict[str, Any]) -> DummyInsertResult:
        self.inserted_docs.append(doc)
        # Use a predictable fake ObjectId string
        return DummyInsertResult("656f1f77bcf86cd799439011")


class DummySocketIO:
    def __init__(self):
        self.emitted: List[Tuple[str, Dict[str, Any]]] = []

    def emit(self, event: str, data: Dict[str, Any]) -> None:
        self.emitted.append((event, data))


def build_source_task(
    *,
    creatorId="creator_1",
    ownerId="owner_1",
    title="Recurring Task",
    description="Desc",
    priority="high",
    assigned_users=None,
    tags=None,
    project="proj1",
    is_recurring=True,
    recurrence_interval_days=3,
    recurring_series_id="REC-ABCDEFGH",
    taskId="TSK-AAAAAA",
    due_date="01-01-2025",
) -> Dict[str, Any]:
    if assigned_users is None:
        assigned_users = ["userX"]
    if tags is None:
        tags = ["tag1"]

    return {
        "creatorId": creatorId,
        "ownerId": ownerId,
        "title": title,
        "description": description,
        "priority": priority,
        "assigned_users": assigned_users,
        "tags": tags,
        "project": project,
        "is_recurring": is_recurring,
        "recurrence_interval_days": recurrence_interval_days,
        "recurring_series_id": recurring_series_id,
        "taskId": taskId,
        "due_date": due_date,
    }


# -----------------------------
# Unit tests for core behavior
# -----------------------------
def test_should_create_next_task_true():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = True

    task = build_source_task(is_recurring=True, recurrence_interval_days=5)
    assert service.should_create_next_task(task) is True


def test_should_create_next_task_disabled():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = False

    task = build_source_task(is_recurring=True, recurrence_interval_days=5)
    assert service.should_create_next_task(task) is False


@pytest.mark.parametrize(
    "payload,expected_valid,expected_msg_sub",
    [
        # Non-recurring passes
        ({"is_recurring": False}, True, None),
        # Missing interval when recurring
        ({"is_recurring": True}, False, "recurrence_interval_days is required"),
        # Non-integer interval
        ({"is_recurring": True, "recurrence_interval_days": "abc"}, False, "must be a valid integer"),
        # Interval < 1
        ({"is_recurring": True, "recurrence_interval_days": 0}, False, "must be >= 1"),
        # Valid
        ({"is_recurring": True, "recurrence_interval_days": 2}, True, None),
    ],
)
def test_validate_recurring_fields(payload, expected_valid, expected_msg_sub):
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = True

    is_valid, msg = service.validate_recurring_fields(payload)
    assert is_valid is expected_valid
    if not expected_valid:
        assert expected_msg_sub in msg


def test_prepare_recurring_fields_non_recurring():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = True

    fields = service.prepare_recurring_fields({"is_recurring": False}, is_new_task=True)
    assert fields == {
        "is_recurring": False,
        "recurrence_interval_days": None,
        "recurring_series_id": None,
        "recurring_parent_id": None,
    }


def test_prepare_recurring_fields_recurring_new_task_generates_series_id():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = True

    fields = service.prepare_recurring_fields(
        {"is_recurring": True, "recurrence_interval_days": 7}, is_new_task=True
    )
    assert fields["is_recurring"] is True
    assert fields["recurrence_interval_days"] == 7
    assert fields["recurring_parent_id"] is None
    assert isinstance(fields["recurring_series_id"], str)
    assert fields["recurring_series_id"].startswith("REC-")


def test_prepare_recurring_fields_update_preserves_series_id():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = True

    existing = {
        "is_recurring": True,
        "recurrence_interval_days": 3,
        "recurring_series_id": "REC-OLD12345",
    }
    fields = service.prepare_recurring_fields(existing, is_new_task=False)
    assert fields["recurring_series_id"] == "REC-OLD12345"
    assert fields["recurrence_interval_days"] == 3
    assert fields["recurring_parent_id"] is None


def test_generate_task_id_format():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    task_id = service._generate_task_id()
    assert re.fullmatch(r"TSK-[A-Z0-9]{6}", task_id)


def test_build_task_payload_copies_properties():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)

    src = build_source_task(recurrence_interval_days=4)
    new_due = "10-10-2025"
    payload = service._build_task_payload(src, new_due)

    # Identity fields
    assert re.fullmatch(r"TSK-[A-Z0-9]{6}", payload["taskId"])
    assert payload["status"] == "to_do"
    assert payload["due_date"] == new_due
    assert "datetime_created" in payload

    # Copied fields
    for k in ["creatorId", "ownerId", "title", "description", "priority", "project"]:
        assert payload[k] == src[k]
    assert payload["assigned_users"] == src["assigned_users"]
    assert payload["tags"] == src["tags"]

    # Recurring fields
    assert payload["is_recurring"] is True
    assert payload["recurrence_interval_days"] == src["recurrence_interval_days"]
    assert payload["recurring_series_id"] == src["recurring_series_id"]
    assert payload["recurring_parent_id"] == src["taskId"]


def test_create_next_task_success_emits_and_inserts():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = True

    src = build_source_task(recurrence_interval_days=2)
    new_task = service.create_next_task(src)
    assert new_task is not None

    # Insert called exactly once
    assert len(coll.inserted_docs) == 1
    inserted = coll.inserted_docs[0]

    # Basic shape checks
    assert inserted["recurring_parent_id"] == src["taskId"]
    assert inserted["recurring_series_id"] == src["recurring_series_id"]
    assert inserted["status"] == "to_do"
    assert inserted["is_recurring"] is True

    # Due date format dd-mm-YYYY
    assert re.fullmatch(r"\d{2}-\d{2}-\d{4}", inserted["due_date"])

    # Socket event was emitted
    assert len(sio.emitted) == 1
    event, data = sio.emitted[0]
    assert event == "task_created"
    assert data["_id"] == "656f1f77bcf86cd799439011"
    assert data["taskId"] == inserted["taskId"]


def test_create_next_task_disabled_noop():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = False

    src = build_source_task(recurrence_interval_days=2)
    result = service.create_next_task(src)
    assert result is None
    assert coll.inserted_docs == []
    assert sio.emitted == []


def test_create_next_task_invalid_interval_noop():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = True

    # Interval missing
    src = build_source_task()
    del src["recurrence_interval_days"]
    result = service.create_next_task(src)
    assert result is None
    assert coll.inserted_docs == []
    assert sio.emitted == []

    # Interval invalid
    src2 = build_source_task(recurrence_interval_days=0)
    result2 = service.create_next_task(src2)
    assert result2 is None
    assert coll.inserted_docs == []
    assert sio.emitted == []


def test_create_next_task_timezone_fallback(monkeypatch):
    """
    Force ZoneInfo to raise to hit the fallback path where datetime.now() is used without tz.
    """
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = True

    class BrokenZoneInfo:
        def __call__(self, tz_name: str):
            raise Exception("TZ not available")

    monkeypatch.setattr(rs, "ZoneInfo", BrokenZoneInfo())

    src = build_source_task(recurrence_interval_days=1)
    new_task = service.create_next_task(src)
    assert new_task is not None
    assert len(coll.inserted_docs) == 1
    inserted = coll.inserted_docs[0]
    assert re.fullmatch(r"\d{2}-\d{2}-\d{4}", inserted["due_date"])

def test_is_enabled_reflects_flag():
    coll = DummyTasksCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)

    # By default mirrors module flag; just verify method returns current flag
    assert service.is_enabled() == service.enabled

    # Flip and verify
    service.enabled = False
    assert service.is_enabled() is False
    service.enabled = True
    assert service.is_enabled() is True


def test_create_next_task_exception_path_returns_none(monkeypatch):
    class BrokenCollection(DummyTasksCollection):
        def insert_one(self, doc):  # type: ignore[override]
            raise RuntimeError("boom")

    coll = BrokenCollection()
    sio = DummySocketIO()
    service = rs.RecurringTaskService(coll, sio)
    service.enabled = True

    src = build_source_task(recurrence_interval_days=2)
    # Should catch and return None without raising
    result = service.create_next_task(src)
    assert result is None
    # Ensure nothing emitted when insert failed
    assert sio.emitted == []


def test_emit_task_created_event_handles_emit_failure(monkeypatch):
    class BrokenSocket(DummySocketIO):
        def emit(self, event, data):  # type: ignore[override]
            raise RuntimeError("emit failed")

    coll = DummyTasksCollection()
    sio = BrokenSocket()
    service = rs.RecurringTaskService(coll, sio)

    # Should not raise even if emit fails internally
    service._emit_task_created_event({"taskId": "TSK-XXXXXX"}, "some_id")  # noqa: SLF001


def test_initialize_and_get_recurring_service_enabled(monkeypatch):
    # Force enabled branch in initialize_recurring_service
    monkeypatch.setattr(rs, "ENABLE_RECURRING_TASKS", True)
    coll = DummyTasksCollection()
    sio = DummySocketIO()

    inst = rs.initialize_recurring_service(coll, sio)
    # get_recurring_service should return the same instance
    assert rs.get_recurring_service() is inst
    assert inst.is_enabled() is True


def test_initialize_recurring_service_disabled_branch(monkeypatch):
    # Force disabled branch to hit alternative print path
    monkeypatch.setattr(rs, "ENABLE_RECURRING_TASKS", False)
    coll = DummyTasksCollection()
    sio = DummySocketIO()

    inst = rs.initialize_recurring_service(coll, sio)
    assert inst.is_enabled() is False