import os
from datetime import date, datetime, timedelta
from typing import Dict, Iterable, List, Optional
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Singapore")

import requests
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from flask import Flask, jsonify, request
from flask_cors import CORS
from bson import ObjectId

from connection import get_mongodb_connection

app = Flask(__name__)
CORS(app)

client, db, tasks_collection, projects_collection = get_mongodb_connection()

# Single collection to store all team summary snapshots
team_reports_collection = db["team_reports"]
# Ensure unique constraint per (teamSlug, periodType, period.startDate)
team_reports_collection.create_index(
    [("teamSlug", 1), ("periodType", 1), ("period.startDate", 1)],
    unique=True,
)
scheduler = BackgroundScheduler(timezone="Asia/Singapore")

PRIORITY_MAP: Dict[str, float] = {
    "low": 1.0,
    "medium": 2.0,
    "high": 3.0,
    "urgent": 4.0,
}

DEFAULT_USER_ENDPOINTS = [
    os.getenv("USERS_SERVICE_URL"),
    "http://users-service:5710/get_all_users",
    "http://localhost:5710/get_all_users",
]


def slugify(value: str) -> str:
    cleaned = [
        ch.lower() if ch.isalnum() else "_"
        for ch in value.strip()
    ]
    slug = "".join(cleaned).strip("_")
    return slug or "team"


def to_iso(d: date) -> str:
    return datetime.combine(d, datetime.min.time()).isoformat() + "Z"


def fetch_hr_directory() -> List[Dict[str, str]]:
    for endpoint in DEFAULT_USER_ENDPOINTS:
        if not endpoint:
            continue
        try:
            response = requests.get(endpoint, timeout=5)
            if response.ok:
                data = response.json()
                if isinstance(data, list):
                    return data  # type: ignore[return-value]
        except requests.RequestException:
            continue
    return []


def normalize_priority(priority: object) -> Optional[float]:
    if priority is None:
        return None
    if isinstance(priority, (int, float)):
        return float(priority)
    if isinstance(priority, str):
        cleaned = priority.strip().lower()
        if cleaned in PRIORITY_MAP:
            return PRIORITY_MAP[cleaned]
        try:
            return float(cleaned)
        except ValueError:
            return None
    return None


def build_period(period_type: str, ref: datetime) -> Dict[str, str]:
    if period_type == "weekly":
        start = ref.date() - timedelta(days=ref.weekday())
        end = start + timedelta(days=6)
    else:
        start = ref.replace(day=1).date()
        next_month = (start.replace(day=28) + timedelta(days=4)).replace(day=1)
        end = next_month - timedelta(days=1)
    return {
        "periodType": period_type,
        "startDate": to_iso(start),
        "endDate": to_iso(end),
        "generatedOn": ref.astimezone(ZoneInfo("UTC")).isoformat().replace('+00:00', 'Z'),
    }


def collect_team_tasks(user_ids: Iterable[str]) -> List[Dict[str, object]]:
    ids = list({uid for uid in user_ids if uid})
    if not ids:
        return []
    query = {
        "$or": [
            {"assigned_users": {"$in": ids}},
            {"ownerId": {"$in": ids}},
            {"creatorId": {"$in": ids}},
        ]
    }
    projection = {"_id": 0}
    return list(tasks_collection.find(query, projection))


def project_name_lookup(project_ids: Iterable[str]) -> Dict[str, str]:
    ids = [pid for pid in set(project_ids) if pid]
    if not ids:
        return {}
    name_map: Dict[str, str] = {}
    cursor = projects_collection.find(
        {
            "$or": [
                {"project_id": {"$in": ids}},
                {"projectId": {"$in": ids}},
            ]
        },
        {"_id": 0, "project_id": 1, "projectId": 1, "name": 1, "project_name": 1},
    )
    for doc in cursor:
        project_id = (
            doc.get("project_id")
            or doc.get("projectId")
            or doc.get("projectID")
        )
        if isinstance(project_id, str):
            name = doc.get("name") or doc.get("project_name") or project_id
            name_map[project_id] = str(name)
    return name_map


def compute_metrics(tasks: List[Dict[str, object]]) -> Dict[str, object]:
    total_tasks = len(tasks)
    completed_tasks = sum(1 for t in tasks if str(t.get("status", "")).lower() == "done")
    completion_rate = (completed_tasks / total_tasks * 100) if total_tasks else 0.0

    completed_priorities: List[float] = []
    for task in tasks:
        if str(task.get("status", "")).lower() != "done":
            continue
        normalized = normalize_priority(task.get("priority"))
        if normalized is not None:
            completed_priorities.append(normalized)

    average_priority = (
        sum(completed_priorities) / len(completed_priorities)
        if completed_priorities
        else None
    )

    return {
        "totalTasks": total_tasks,
        "completedTasks": completed_tasks,
        "completionRate": round(completion_rate, 2),
        "averageCompletedPriority": round(average_priority, 2) if average_priority is not None else None,
    }


def build_task_payload(task: Dict[str, object], users: Dict[str, Dict[str, str]]) -> Dict[str, object]:
    assigned = [
        {
            "userId": uid,
            "displayName": users.get(uid, {}).get("username", uid),
        }
        for uid in task.get("assigned_users", [])
        if isinstance(uid, str)
    ]
    owner_id = task.get("ownerId") if isinstance(task.get("ownerId"), str) else None
    creator_id = task.get("creatorId") if isinstance(task.get("creatorId"), str) else None

    return {
        "taskId": task.get("taskId"),
        "title": task.get("title"),
        "status": task.get("status"),
        "priority": task.get("priority"),
        "dueDate": task.get("due_date"),
        "ownerId": owner_id,
        "ownerName": users.get(owner_id or "", {}).get("username", owner_id),
        "creatorId": creator_id,
        "creatorName": users.get(creator_id or "", {}).get("username", creator_id),
        "assignedUsers": assigned,
    }


def build_projects(tasks: List[Dict[str, object]], users: Dict[str, Dict[str, str]]) -> List[Dict[str, object]]:
    projects: Dict[str, List[Dict[str, object]]] = {}
    for task in tasks:
        project_id = task.get("project") or task.get("projectId")
        if not isinstance(project_id, str):
            project_id = "unassigned"
        payload = build_task_payload(task, users)
        projects.setdefault(project_id, []).append(payload)

    project_lookup = project_name_lookup(projects.keys())

    result: List[Dict[str, object]] = []
    for project_id, project_tasks in projects.items():
        project_tasks.sort(key=lambda x: (str(x.get("status", "")), str(x.get("title", ""))))
        # Exclude personal projects from team summaries
        project_name = project_lookup.get(
            project_id,
            project_id.title() if project_id == "unassigned" else project_id,
        )
        if str(project_name).strip().lower() == "personal tasks":
            continue
        result.append(
            {
                "projectId": project_id,
                "projectName": project_name,
                "tasks": project_tasks,
            }
        )

    result.sort(key=lambda x: x.get("projectName", ""))
    return result


def store_snapshot(team: str, team_slug: str, period_type: str, period: Dict[str, str], snapshot: Dict[str, object]) -> None:
    # Persist into a single collection (team_reports) with one document per team-period
    snapshot_record = {
        "team": team,
        "teamSlug": team_slug,
        "period": period,
        "periodType": period_type,
        "metrics": snapshot["metrics"],
        "projects": snapshot["projects"],
        "updatedAt": datetime.now(ZoneInfo("UTC")).isoformat().replace("+00:00", "Z"),
    }

    # Composite unique key used for upsert
    filter_key = {
        "teamSlug": team_slug,
        "periodType": period_type,
        "period.startDate": period["startDate"],
    }

    team_reports_collection.update_one(
        filter_key,
        {
            "$set": snapshot_record,
            "$setOnInsert": {
                "createdAt": datetime.now(ZoneInfo("UTC")).isoformat().replace("+00:00", "Z")
            },
        },
        upsert=True,
    )

    # Optional: clean up legacy per-report collection to reduce clutter
    if str(os.getenv("TEAM_REPORTS_DROP_LEGACY_COLLECTIONS", "false")).strip().lower() in {"1", "true", "yes"}:
        try:
            end_dt = datetime.fromisoformat(period["endDate"].replace("Z", ""))
            if period_type == "weekly":
                legacy_collection = f"{team_slug}_weekly_{end_dt.strftime('%d_%m_%y')}"
            else:
                legacy_collection = f"{team_slug}_{end_dt.strftime('%m_%Y')}_monthly"
            if legacy_collection in db.list_collection_names():
                db.drop_collection(legacy_collection)
        except Exception:
            # Ignore cleanup errors to avoid interrupting report generation
            pass
    # Optional: clean up legacy per-report collection to reduce clutter
    # Enable by setting TEAM_REPORTS_DROP_LEGACY_COLLECTIONS=true
    if str(os.getenv("TEAM_REPORTS_DROP_LEGACY_COLLECTIONS", "false")).strip().lower() in {"1", "true", "yes"}:
        try:
            end_dt = datetime.fromisoformat(period["endDate"].replace("Z", ""))
            if period_type == "weekly":
                legacy_collection = f"{team_slug}_weekly_{end_dt.strftime('%d_%m_%y')}"
            else:
                legacy_collection = f"{team_slug}_{end_dt.strftime('%m_%Y')}_monthly"
            if legacy_collection in db.list_collection_names():
                db.drop_collection(legacy_collection)
        except Exception:
            # Ignore cleanup errors to avoid interrupting report generation
            pass


def generate_reports(period_type: str) -> None:
    users = fetch_hr_directory()
    user_lookup: Dict[str, Dict[str, str]] = {}
    for user in users:
        user_id = user.get("user_id") or user.get("userId")
        if isinstance(user_id, str):
            user_lookup[user_id] = user

    teams: Dict[str, List[Dict[str, str]]] = {}
    for user in users:
        team_name = user.get("team") or "Unassigned"
        if not isinstance(team_name, str) or not team_name.strip():
            team_name = "Unassigned"
        teams.setdefault(team_name, []).append(user)

    now = datetime.now(TZ)
    period = build_period(period_type, now)

    for team_name, members in teams.items():
        member_ids = [m.get("user_id") or m.get("userId") for m in members if isinstance(m.get("user_id") or m.get("userId"), str)]
        team_tasks = collect_team_tasks(member_ids)

        # Exclude tasks that belong to the personal project ("Personal Tasks")
        project_ids = [
            (t.get("project") or t.get("projectId"))
            for t in team_tasks
            if isinstance(t.get("project") or t.get("projectId"), str)
        ]
        name_map = project_name_lookup(project_ids)

        def _is_personal_project(pid: str) -> bool:
            name = str(name_map.get(pid, "") or "").strip().lower()
            return name == "personal tasks"

        filtered_tasks = []
        for t in team_tasks:
            pid = t.get("project") or t.get("projectId")
            if isinstance(pid, str) and _is_personal_project(pid):
                continue
            filtered_tasks.append(t)

        metrics = compute_metrics(filtered_tasks)
        projects = build_projects(filtered_tasks, user_lookup)
        team_slug = slugify(team_name)

        snapshot = {
            "team": team_name,
            "teamSlug": team_slug,
            "period": period,
            "periodType": period_type,
            "metrics": metrics,
            "projects": projects,
        }

        store_snapshot(team_name, team_slug, period_type, period, snapshot)


def run_weekly_job() -> None:
    generate_reports("weekly")


def run_monthly_job() -> None:
    generate_reports("monthly")


@app.route("/health", methods=["GET"])
def health() -> object:
    return jsonify({"status": "ok", "service": "team-summary-service"}), 200


@app.route("/team-reports", methods=["GET"])
def list_reports() -> object:
    team = request.args.get("team")
    period_type = request.args.get("periodType")

    query: Dict[str, object] = {}
    if team:
        query["team"] = team
    if period_type:
        query["periodType"] = period_type

    # Read directly from the unified collection
    projection = {
        "team": 1,
        "teamSlug": 1,
        "periodType": 1,
        "period.startDate": 1,
        "period.endDate": 1,
        "period.generatedOn": 1,
    }
    docs = list(team_reports_collection.find(query, projection))
    # Sort by generated timestamp descending
    docs.sort(key=lambda d: (d.get("period", {}) or {}).get("generatedOn", ""), reverse=True)

    result: List[Dict[str, object]] = []
    for d in docs:
        period = d.get("period", {}) or {}
        result.append(
            {
                "team": d.get("team", ""),
                "teamSlug": d.get("teamSlug", ""),
                "periodType": d.get("periodType", ""),
                "periodStart": period.get("startDate", ""),
                "periodEnd": period.get("endDate", ""),
                "generatedAt": period.get("generatedOn", ""),
                # Keep the same field name the frontend expects; now it is the ObjectId string
                "collection": str(d.get("_id")),
            }
        )

    return jsonify(result), 200


@app.route("/team-reports/<string:report_ref>", methods=["GET"])
def get_report(report_ref: str) -> object:
    if not report_ref:
        return jsonify({"error": "Report reference is required"}), 400

    # New model: treat report_ref as the document ObjectId in 'team_reports'
    try:
        if len(report_ref) == 24:
            oid = ObjectId(report_ref)
            doc = team_reports_collection.find_one({"_id": oid}, {"_id": 0})
            if doc:
                return jsonify(doc), 200
    except Exception:
        # fall through to legacy handling
        pass

    # Legacy model: treat report_ref as a dynamic collection name
    if report_ref in db.list_collection_names():
        doc = db[report_ref].find_one({}, {"_id": 0})
        if doc:
            return jsonify(doc), 200
        return jsonify({"error": "Report is empty"}), 404

    return jsonify({"error": "Report not found"}), 404


@app.route("/team-reports/run", methods=["POST"])
def trigger_report_generation() -> object:
    payload = request.get_json(silent=True) or {}
    period_type = str(payload.get("periodType", "weekly")).lower()
    if period_type not in {"weekly", "monthly"}:
        return jsonify({"error": "periodType must be 'weekly' or 'monthly'"}), 400

    generate_reports(period_type)
    return jsonify({"status": "ok", "periodType": period_type}), 200


scheduler.add_job(run_weekly_job, CronTrigger(day_of_week="fri", hour=18, minute=0, timezone=TZ))
scheduler.add_job(run_monthly_job, CronTrigger(day="last", hour=18, minute=0, timezone=TZ))
if not scheduler.running:
    scheduler.start()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("TEAM_SUMMARY_PORT", "5712")))
