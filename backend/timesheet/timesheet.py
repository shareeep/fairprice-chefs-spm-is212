import os
import logging
import sys
from datetime import datetime
from typing import Optional, Dict, Any
from functools import wraps

from flask import Flask, jsonify, request
from flask_cors import CORS
from pymongo import MongoClient, ASCENDING, ReturnDocument
from pymongo.database import Database
from pymongo.errors import PyMongoError
import requests
import jwt

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})
app.config["JSON_SORT_KEYS"] = False

logger = logging.getLogger("timesheet")
logging.basicConfig(level=logging.INFO, stream=sys.stdout)

# MongoDB setup
MONGODB_URI = os.getenv(
    "MONGODB_URI",
    "mongodb://admin:admin123@mongodb:27017/fairprice_db?authSource=admin",
)
MONGODB_DB = os.getenv("MONGODB_DB", "fairprice_db")
CONNECT_TIMEOUT_MS = int(os.getenv("MONGODB_CONNECT_TIMEOUT_MS", "5000"))

client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=CONNECT_TIMEOUT_MS)
db: Optional[Database] = None
timesheets = None
projects = None
tasks = None


def init_db() -> None:
    """Initialize MongoDB and ensure indexes"""
    global db, timesheets, projects, tasks
    try:
        client.admin.command("ping")
        db = client[MONGODB_DB]
        timesheets = db["timesheets"]
        projects = db["projects"]
        tasks = db["tasks"]
        # Indexes
        timesheets.create_index(
            [("user_id", ASCENDING), ("project_id", ASCENDING)],
            name="user_project_unique",
            unique=True,
        )
        timesheets.create_index([("user_id", ASCENDING)])
        timesheets.create_index([("project_id", ASCENDING)])
        timesheets.create_index([("department", ASCENDING)])
        timesheets.create_index([("team", ASCENDING)])
        logger.info("MongoDB connected and indexes ensured for timesheets")
    except PyMongoError as e:
        logger.error(f"MongoDB init failed: {e}")


init_db()

# Users service URL
USERS_SERVICE_URL = os.getenv("USERS_SERVICE_URL", "http://users-service:5710")


# ==================== SIMPLE INLINE AUTH ====================
def get_user_from_token(token: str) -> Optional[Dict[str, Any]]:
    """Extract user info from JWT token"""
    try:
        jwt_secret = os.getenv("SUPABASE_JWT_SECRET")
        if not jwt_secret:
            logger.error("SUPABASE_JWT_SECRET not set")
            return None

        payload = jwt.decode(
            token, jwt_secret, algorithms=["HS256"], audience="authenticated"
        )

        return {
            "id": payload.get("sub"),
            "email": payload.get("email"),
            "role": str(payload.get("user_role", "staff")).lower(),
            "username": payload.get("username"),
            "team": payload.get("team"),
            "department": payload.get("department"),
        }
    except Exception as e:
        logger.warning(f"Token decode failed: {e}")
        return None


def require_auth(f):
    """Simple decorator for authentication"""

    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get("Authorization")
        if not auth_header or not auth_header.startswith("Bearer "):
            return jsonify({"error": "Authorization required"}), 401

        token = auth_header.split(" ")[1]
        user_data = get_user_from_token(token)

        if not user_data:
            return jsonify({"error": "Invalid or expired token"}), 401

        return f(user_data, *args, **kwargs)

    return decorated


# ==================== END SIMPLE AUTH ====================


def _get_user_profile(user_id: str) -> Dict[str, Any]:
    """Fetch department/team for a user from users-service"""
    try:
        url = f"{USERS_SERVICE_URL}/get_user/{user_id}"
        resp = requests.get(url, timeout=5)
        if resp.status_code != 200:
            alt = f"http://localhost:5710/get_user/{user_id}"
            resp = requests.get(alt, timeout=5)
        if resp.status_code == 200:
            data = resp.json()
            if isinstance(data, dict) and "error" not in data:
                return data
    except Exception as e:
        logger.warning(f"Failed to fetch user profile: {e}")
    return {}


def _has_project_access(user_id: str, project_id: str) -> bool:
    """
    User can log time if they:
    1. Own the project
    2. Are a member of the project
    3. Have tasks in the project (creator, owner, or assigned)
    """
    try:
        if projects is None:
            logger.warning("Projects collection is not available.")
            return False

        doc = projects.find_one({"project_id": project_id, "deleted": {"$ne": True}})
        if not doc:
            logger.warning(f"Project not found or is deleted: {project_id}")
            return False

        # 1. Check if the user is the project owner
        owner_id = str(doc.get("owner_id") or doc.get("ownerId") or "")
        if owner_id == user_id:
            logger.info(
                f"Access granted: user {user_id} is owner of project {project_id}"
            )
            return True

        # 2. Check if the user is in the members list (support both dict and string formats)
        members = doc.get("members", [])
        if isinstance(members, list):
            for member in members:
                if isinstance(member, dict) and str(member.get("user_id")) == user_id:
                    logger.info(
                        f"Access granted: user {user_id} is in members list of project {project_id}"
                    )
                    return True
                elif isinstance(member, str) and member == user_id:
                    logger.info(
                        f"Access granted: user {user_id} is in members list (legacy format) of project {project_id}"
                    )
                    return True

        # 3. Check if user has any tasks in this project (task-based membership)
        if tasks is not None:
            task_query = {
                "$and": [
                    {"$or": [{"project_id": project_id}, {"project": project_id}]},
                    {
                        "$or": [
                            {"creatorId": user_id},
                            {"ownerId": user_id},
                            {"assigned_users": {"$in": [user_id]}},
                        ]
                    },
                ]
            }
            task_count = tasks.count_documents(task_query)
            if task_count > 0:
                logger.info(
                    f"Access granted: user {user_id} has {task_count} tasks in project {project_id}"
                )
                return True

        logger.warning(
            f"Access denied for user {user_id} on project {project_id}. Not owner, member, or task assignee."
        )
        return False
    except Exception as e:
        logger.exception(
            f"Error checking project access for user {user_id} on project {project_id}: {e}"
        )
        return False


@app.get("/health")
def health():
    try:
        client.admin.command("ping")
        db_ok = True
    except Exception:
        db_ok = False
    return jsonify({"status": "ok", "service": "timesheet-api", "db": db_ok}), 200


@app.get("/api/timesheets")
@require_auth
def list_timesheets(user_data):
    """List current user's timesheets (enriched with project name)"""
    try:
        if timesheets is None:
            return jsonify({"error": "DB not initialized"}), 500
        user_id = str(user_data["id"])
        cursor = timesheets.find({"user_id": user_id}, {"_id": 0})
        items = list(cursor)
        # Enrich with project names
        pids = list({it.get("project_id") for it in items if it.get("project_id")})
        name_map: Dict[str, str] = {}
        if projects is not None and pids:
            proj_cursor = projects.find(
                {"project_id": {"$in": pids}, "type": {"$ne": "personal"}},
                {"_id": 0, "project_id": 1, "name": 1, "type": 1},
            )
            for p in proj_cursor:
                name_map[str(p.get("project_id"))] = str(p.get("name", ""))

        final_items = []
        for it in items:
            if it.get("project_id") in name_map:
                it["project_name"] = name_map.get(it.get("project_id"), "")
                final_items.append(it)
        return jsonify({"success": True, "data": final_items}), 200
    except Exception as e:
        logger.exception("Failed to list timesheets")
        return jsonify({"error": str(e)}), 500


@app.get("/api/timesheets/project/<project_id>")
@require_auth
def get_timesheet_for_project(user_data, project_id):
    """Get the current user's timesheet for a specific project"""
    try:
        if timesheets is None:
            return jsonify({"error": "DB not initialized"}), 500
        user_id = str(user_data["id"])
        doc = timesheets.find_one(
            {"user_id": user_id, "project_id": project_id}, {"_id": 0}
        )
        if not doc:
            return jsonify({"error": "Timesheet not found"}), 404
        # Add project name
        if projects is not None:
            p = projects.find_one({"project_id": project_id}, {"_id": 0, "name": 1})
            if p:
                doc["project_name"] = p.get("name", "")
        return jsonify({"success": True, "data": doc}), 200
    except Exception as e:
        logger.exception("Failed to get timesheet")
        return jsonify({"error": str(e)}), 500


@app.post("/api/timesheets")
@require_auth
def upsert_timesheet(user_data):
    """Create or update the timesheet entry for current user and project"""
    try:
        if timesheets is None:
            return jsonify({"error": "DB not initialized"}), 500
        payload = request.get_json() or {}
        project_id = str(payload.get("project_id") or "").strip()
        hours_raw = payload.get("hours")
        if not project_id:
            return jsonify({"error": "project_id is required"}), 400
        try:
            hours = float(hours_raw)
            if hours < 0:
                return jsonify({"error": "hours must be >= 0"}), 400
        except Exception:
            return jsonify({"error": "hours must be a number"}), 400

        user_id = str(user_data["id"])
        # Verify project access
        if not _has_project_access(user_id, project_id):
            return jsonify({"error": "Access denied to project"}), 403

        # Fetch department/team at update time
        uprof = _get_user_profile(user_id)
        department = str(uprof.get("department") or "")
        team = str(uprof.get("team") or "")

        now = datetime.utcnow().isoformat() + "Z"
        doc = timesheets.find_one_and_update(
            {"user_id": user_id, "project_id": project_id},
            {
                "$set": {
                    "hours": hours,
                    "department": department,
                    "team": team,
                    "updated_date": now,
                    "updated_by": user_id,
                },
                "$setOnInsert": {
                    "created_date": now,
                    "created_by": user_id,
                    "user_id": user_id,
                    "project_id": project_id,
                },
            },
            upsert=True,
            return_document=ReturnDocument.AFTER,
            projection={"_id": 0},
        )
        # Add project name
        if projects is not None:
            p = projects.find_one({"project_id": project_id}, {"_id": 0, "name": 1})
            if p:
                doc["project_name"] = p.get("name", "")
        return (
            jsonify({"success": True, "message": "Timesheet updated", "data": doc}),
            200,
        )
    except Exception as e:
        logger.exception("Failed to upsert timesheet")
        return jsonify({"error": str(e)}), 500


@app.get("/api/timesheets/all")
@require_auth
def list_all_timesheets(user_data):
    """List all timesheets (HR/Manager only) with optional filters"""
    try:
        # Simple role check
        user_role = user_data.get("role", "").lower()
        if user_role not in ["hr", "manager"]:
            return jsonify({"error": "Access denied. HR or Manager role required"}), 403

        if timesheets is None:
            return jsonify({"error": "DB not initialized"}), 500
        # Optional filters
        project_id = request.args.get("project_id")
        department = request.args.get("department")
        team = request.args.get("team")
        query: Dict[str, Any] = {}
        if project_id:
            query["project_id"] = project_id
        if department:
            query["department"] = department
        if team:
            query["team"] = team
        cursor = timesheets.find(query, {"_id": 0})
        items = list(cursor)
        # Enrich names
        pids = list({it.get("project_id") for it in items if it.get("project_id")})
        name_map: Dict[str, str] = {}
        if projects is not None and pids:
            proj_cursor = projects.find(
                {"project_id": {"$in": pids}}, {"_id": 0, "project_id": 1, "name": 1}
            )
            for p in proj_cursor:
                name_map[str(p.get("project_id"))] = str(p.get("name", ""))
        for it in items:
            it["project_name"] = name_map.get(it.get("project_id"), "")
        return jsonify({"success": True, "data": items}), 200
    except Exception as e:
        logger.exception("Failed to list all timesheets")
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    port = int(os.getenv("TIMESHEET_SERVICE_PORT", "5705"))
    debug = os.getenv("FLASK_DEBUG", "True") == "True"
    app.run(host="0.0.0.0", port=port, debug=debug)
