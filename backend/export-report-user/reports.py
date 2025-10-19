import os
from datetime import datetime
from typing import Optional, Dict, Any

from flask import Flask, jsonify, request
from flask_cors import CORS

from connection import get_mongodb_connection

print("🚀 Starting export-report-user service...", flush=True)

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
print("🌐 CORS configured", flush=True)

# Initialize MongoDB connection at startup
client, db, tasks, subtasks = get_mongodb_connection()
print("🗄️  Mongo collections ready (tasks, subtasks)", flush=True)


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


@app.route("/health", methods=["GET"])
def health_check():
    return jsonify({"status": "healthy", "service": "export-report-user"}), 200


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
            project_match = {"$or": [{"project_id": project_id}, {"project": project_id}]}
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


if __name__ == "__main__":  # pragma: no cover
    # For development only
    print("🔧 Running export-report-user in development mode", flush=True)
    app.run(host="0.0.0.0", port=5704, debug=True)
else:  # pragma: no cover
    # For production with Gunicorn
    print("🚀 export-report-user service is ready!", flush=True)