from datetime import datetime
from typing import Optional, Dict, Any, Set

from flask import Flask, jsonify, request
from flask_cors import CORS

from connection import get_mongodb_connection

print("Starting reports-service...", flush=True)

app = Flask(__name__)
CORS(
    app,
    resources={
        r"/*": {
            "origins": ["http://localhost:5173", "http://localhost:3000", "*"],
            "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization"],
        }
    },
)
print("CORS configured", flush=True)

# Initialize MongoDB connection at startup
client, db, tasks, subtasks = get_mongodb_connection()
# Access projects and timesheets collections via db for project-level reports
projects = db["projects"]
timesheets = db["timesheets"]
print("Mongo collections ready (tasks, subtasks, projects, timesheets)", flush=True)


def _parse_date_input(value: Optional[str]) -> Optional[str]:
    """
    Accepts:
      - ISO 8601 date/time (e.g. 2025-10-19T10:30:00Z or 2025-10-19)
      - DD-MM-YYYY (e.g. 19-10-2025)
    Returns an ISO string (YYYY-MM-DDTHH:MM:SS) for lexicographic comparisons,
    or None if input is falsy or invalid.
    """
    if not value:
        return None

    try:
        # Try ISO first
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))  # allow Z
        return dt.isoformat()
    except Exception:
        pass

    try:
        # Try DD-MM-YYYY
        dt = datetime.strptime(value, "%d-%m-%Y")
        # Normalize to start of day ISO for stable comparisons
        dt = dt.replace(hour=0, minute=0, second=0, microsecond=0)
        return dt.isoformat()
    except Exception:
        return None


# Helper to parse DD-MM-YYYY due date strings
def _parse_due_date_ddmmyyyy(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        day, month, year = value.split("-")
        return datetime(int(year), int(month), int(day))
    except Exception:
        return None


def _get_unique_staff_ids(
    project: Optional[Dict[str, Any]], tasks_list: list
) -> Set[str]:
    staff_ids: Set[str] = set()
    # From project members (array of strings or dicts)
    if project:
        members = project.get("members", [])
        for m in members:
            if isinstance(m, dict):
                uid = m.get("user_id")
                if uid:
                    staff_ids.add(str(uid))
            elif m:
                staff_ids.add(str(m))
        # Project owner
        owner = project.get("owner_id")
        if owner:
            staff_ids.add(str(owner))
    # From tasks involvement
    for t in tasks_list:
        for key in ("ownerId", "creatorId"):
            val = t.get(key)
            if val:
                staff_ids.add(str(val))
        for uid in t.get("assigned_users") or []:
            if uid:
                staff_ids.add(str(uid))
    # Cleanup
    staff_ids.discard("")
    return staff_ids


def _calculate_project_metrics(
    tasks_list: list, subtasks_map: Dict[str, Any], project_id: str
) -> Dict[str, Any]:
    total_tasks = len(tasks_list)
    completed_tasks = sum(1 for t in tasks_list if str(t.get("status")) == "done")

    # Overdue = now > due_date AND status != "done"
    now = datetime.now()
    overdue_tasks = 0
    for t in tasks_list:
        if str(t.get("status")) == "done":
            continue
        due = _parse_due_date_ddmmyyyy(t.get("due_date"))
        if due and now > due:
            overdue_tasks += 1

    overdue_percentage = (
        round((overdue_tasks / total_tasks) * 100, 2) if total_tasks > 0 else 0.0
    )

    # Regular vs recurring
    regular_tasks_count = sum(1 for t in tasks_list if not t.get("is_recurring"))
    recurring_tasks_count = total_tasks - regular_tasks_count

    # Subtasks metrics
    total_subtasks = 0
    completed_subtasks = 0
    for t in tasks_list:
        subs = subtasks_map.get(t.get("taskId"), []) or []
        total_subtasks += len(subs)
        completed_subtasks += sum(1 for s in subs if str(s.get("status")) == "done")
    subtask_completion_rate = (
        round((completed_subtasks / total_subtasks) * 100, 2)
        if total_subtasks > 0
        else None
    )

    # Calculate total hours from timesheets for this project
    time_taken_hours = None
    try:
        if timesheets is not None:
            pipeline = [
                {"$match": {"project_id": project_id}},
                {"$group": {"_id": None, "total_hours": {"$sum": "$hours"}}},
            ]
            result = list(timesheets.aggregate(pipeline))
            if result and len(result) > 0:
                time_taken_hours = round(result[0].get("total_hours", 0), 2)
            else:
                time_taken_hours = 0.0
    except Exception as e:
        print(
            f"Warning: Failed to calculate timesheet hours for project {project_id}: {e}",
            flush=True,
        )
        time_taken_hours = None

    return {
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "overdue_tasks": overdue_tasks,
        "overdue_percentage": overdue_percentage,
        "total_subtasks": total_subtasks,
        "completed_subtasks": completed_subtasks,
        "subtask_completion_rate": subtask_completion_rate,
        "regular_tasks_count": regular_tasks_count,
        "recurring_tasks_count": recurring_tasks_count,
        "time_taken_hours": time_taken_hours,
    }


def _safe_hours(value: Any) -> float:
    try:
        if value is None:
            return 0.0
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def _round_hours(value: float) -> float:
    return round(value, 2)


def _resolve_project_name(project_id: str) -> str:
    if not project_id or projects is None:
        return project_id
    try:
        doc = projects.find_one(
            {"project_id": project_id},
            {"_id": 0, "name": 1, "project_name": 1},
        )
        if doc:
            name = doc.get("name") or doc.get("project_name")
            if name:
                return str(name)
    except Exception:
        pass
    return project_id


@app.route("/health", methods=["GET"])
def health_check():
    return jsonify({"status": "healthy", "service": "reports-service"}), 200


@app.route("/get_user_report/<user_id>", methods=["GET"])
def get_user_report(user_id: str):
    """
    Returns the raw data required to build a user's task report:
      - tasks where the user is owner or in assigned_users
      - subtasks for each of those tasks

    Optional query params:
      - project_id: filter by project id (exact match)
      - start_date: ISO or DD-MM-YYYY; filters by tasks.datetime_created >= start
      - end_date: ISO or DD-MM-YYYY;   filters by tasks.datetime_created <= end
    """
    try:
        project_id = request.args.get("project_id", "").strip()
        start_date_raw = request.args.get("start_date", "").strip()
        end_date_raw = request.args.get("end_date", "").strip()

        start_iso = _parse_date_input(start_date_raw)
        end_iso = _parse_date_input(end_date_raw)

        # Base query: tasks where user is owner or assigned
        query: Dict[str, Any] = {
            "$or": [{"ownerId": user_id}, {"assigned_users": {"$in": [user_id]}}],
        }

        if project_id and project_id.lower() != "all":
            # Be lenient to current tasks schema: some docs store project in "project", others in "project_id"
            project_match = {
                "$or": [{"project_id": project_id}, {"project": project_id}]
            }
            # If query already has $or for user filter, wrap with $and to combine
            query = {"$and": [query, project_match]}

        # Apply date range against datetime_created if provided
        if start_iso or end_iso:
            date_cond: Dict[str, Any] = {}
            if start_iso:
                date_cond["$gte"] = start_iso
            if end_iso:
                date_cond["$lte"] = end_iso
            query["datetime_created"] = date_cond

        print(f"🔎 Report query: {query}", flush=True)

        tasks_list = list(tasks.find(query, {"_id": 0}))
        print(f"📊 Found {len(tasks_list)} tasks for report", flush=True)

        # Build subtasks map keyed by taskId
        subtasks_map: Dict[str, Any] = {}
        for t in tasks_list:
            tid = t.get("taskId")
            if not tid:
                continue
            st_list = list(subtasks.find({"parentTaskId": tid}, {"_id": 0}))
            subtasks_map[tid] = st_list

        result = {
            "user_id": user_id,
            "count": len(tasks_list),
            "tasks": tasks_list,
            "subtasks": subtasks_map,
        }
        return jsonify(result), 200

    except Exception as e:
        print(f"💥 Error generating user report: {str(e)}", flush=True)
        return jsonify({"error": str(e)}), 500


@app.route("/get_project_report/<project_id>", methods=["GET"])
def get_project_report(project_id: str):
    """
    Returns comprehensive project report data including:
      - Project name (if available)
      - All tasks for the project (both regular and recurring)
      - All subtasks for those tasks
      - Calculated metrics:
          * Number of staff in project (unique members + task participants)
          * Completed tasks (count)
          * Percentage of overdue tasks
          * Subtask completion rate (omit/None if no subtasks)
    """
    try:
        # Fetch project details if available
        project_doc = None
        try:
            project_doc = projects.find_one({"project_id": project_id}, {"_id": 0})
            if not project_doc:
                # Some seed data may store id under "id"
                project_doc = projects.find_one({"id": project_id}, {"_id": 0})
        except Exception:
            project_doc = None

        # Query all tasks for this project (be lenient to schema)
        project_match = {"$or": [{"project_id": project_id}, {"project": project_id}]}
        tasks_list = list(tasks.find(project_match, {"_id": 0}))
        print(f"Found {len(tasks_list)} tasks for project {project_id}", flush=True)

        # Build subtasks map keyed by taskId
        subtasks_map: Dict[str, Any] = {}
        for t in tasks_list:
            tid = t.get("taskId")
            if not tid:
                continue
            st_list = list(subtasks.find({"parentTaskId": tid}, {"_id": 0}))
            subtasks_map[tid] = st_list

        # Calculate metrics (now includes timesheet hours)
        metrics = _calculate_project_metrics(tasks_list, subtasks_map, project_id)

        # Get unique staff IDs and count
        staff_ids = _get_unique_staff_ids(project_doc, tasks_list)

        result = {
            "project_id": project_id,
            "project_name": (project_doc or {}).get("name", project_id),
            "staff_count": len(staff_ids),
            "staff_ids": list(staff_ids),  # Add the list of user IDs
            "tasks": tasks_list,
            "subtasks": subtasks_map,
            "metrics": metrics,
        }
        return jsonify(result), 200
    except Exception as e:
        print(f"Error generating project report: {str(e)}", flush=True)
        return jsonify({"error": str(e)}), 500


@app.route("/hours/departments", methods=["GET"])
def list_departments():
    try:
        values = timesheets.distinct("department") if timesheets is not None else []
        departments = sorted({str(value) for value in values if value})
        return jsonify({"departments": departments}), 200
    except Exception as e:
        print(f"Error listing departments: {e}", flush=True)
        return jsonify({"error": str(e)}), 500


@app.route("/hours/project/<project_id>", methods=["GET"])
def get_project_hours(project_id: str):
    if not project_id:
        return jsonify({"error": "Project ID is required"}), 400

    if timesheets is None:
        return jsonify({"error": "Timesheets collection is not available"}), 500

    try:
        per_user: Dict[str, float] = {}
        total = 0.0

        cursor = timesheets.find(
            {"project_id": project_id},
            {"_id": 0, "user_id": 1, "hours": 1},
        )

        for doc in cursor:
            user_id = str(doc.get("user_id") or "unknown")
            hours = _safe_hours(doc.get("hours"))
            per_user[user_id] = per_user.get(user_id, 0.0) + hours
            total += hours

        contributions = [
            {"user_id": uid, "hours": _round_hours(value)}
            for uid, value in sorted(per_user.items(), key=lambda item: item[1], reverse=True)
        ]

        result = {
            "project_id": project_id,
            "project_name": _resolve_project_name(project_id),
            "total_hours": _round_hours(total),
            "user_contributions": contributions,
        }
        return jsonify(result), 200
    except Exception as e:
        print(f"Error generating project hours report: {e}", flush=True)
        return jsonify({"error": str(e)}), 500


@app.route("/hours/department/<department>", methods=["GET"])
def get_department_hours(department: str):
    if not department:
        return jsonify({"error": "Department is required"}), 400

    if timesheets is None:
        return jsonify({"error": "Timesheets collection is not available"}), 500

    try:
        per_user: Dict[str, float] = {}
        per_project: Dict[str, float] = {}
        total = 0.0
        matched_department = department

        cursor = timesheets.find(
            {"department": {"$regex": f"^{department}$", "$options": "i"}},
            {"_id": 0, "user_id": 1, "project_id": 1, "hours": 1, "department": 1},
        )

        for doc in cursor:
            user_id = str(doc.get("user_id") or "unknown")
            project_id = str(doc.get("project_id") or "unknown")
            department_value = doc.get("department")
            if isinstance(department_value, str) and department_value.strip():
                matched_department = department_value

            hours = _safe_hours(doc.get("hours"))
            per_user[user_id] = per_user.get(user_id, 0.0) + hours
            per_project[project_id] = per_project.get(project_id, 0.0) + hours
            total += hours

        project_breakdown = [
            {
                "project_id": pid,
                "project_name": _resolve_project_name(pid),
                "hours": _round_hours(value),
            }
            for pid, value in sorted(per_project.items(), key=lambda item: item[1], reverse=True)
        ]

        contributions = [
            {"user_id": uid, "hours": _round_hours(value)}
            for uid, value in sorted(per_user.items(), key=lambda item: item[1], reverse=True)
        ]

        result = {
            "department": matched_department,
            "total_hours": _round_hours(total),
            "project_breakdown": project_breakdown,
            "user_contributions": contributions,
        }
        return jsonify(result), 200
    except Exception as e:
        print(f"Error generating department hours report: {e}", flush=True)
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":  # pragma: no cover
    # For development only
    print("Running reports-service in development mode", flush=True)
    app.run(host="0.0.0.0", port=5704, debug=True)
else:  # pragma: no cover
    # For production with Gunicorn
    print("reports-service is ready!", flush=True)
