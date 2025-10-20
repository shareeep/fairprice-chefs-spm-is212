from flask import Flask, request, jsonify
from flask_cors import CORS
from pymongo import MongoClient
from dotenv import load_dotenv
import os

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

load_dotenv()
uri = os.getenv("MONGODB_URI")

client = MongoClient(uri)
db = client["fairprice_db"]
projects = db["projects"]


# get all project names/id for a user (dedup + correct personal handling)
@app.route("/projects/by-user/<user_id>", methods=["GET"])
def get_projects_by_user(user_id):
    try:
        # Treat missing 'deleted' as False (legacy docs)
        deleted_filter = {"$or": [{"deleted": False}, {"deleted": {"$exists": False}}]}

        # Only the owner's personal project should be included
        personal_clause = {"$and": [{"type": "personal"}, {"owner_id": user_id}]}

        # Non-personal projects where the user is owner or member
        # Note: legacy members may be an array of strings; this service supports that.
        non_personal_clause = {
            "$and": [
                {"$or": [{"type": {"$ne": "personal"}}, {"type": {"$exists": False}}]},
                {"$or": [{"owner_id": user_id}, {"members": user_id}]},
            ]
        }

        query = {
            "$and": [deleted_filter, {"$or": [personal_clause, non_personal_clause]}]
        }
        cursor = projects.find(query)

        # Build a stable, de-duplicated mapping
        result = {}
        for proj in cursor:
            pid = proj.get("project_id")
            name = proj.get("name", "")

            # Avoid presenting duplicate-looking "Personal Tasks" options:
            # If a regular project is named "Personal Tasks" and owned by the same user,
            # skip it; we only want the OWN-* personal project to appear in dropdowns.
            if (
                pid
                and str(name or "").strip().lower() == "personal tasks"
                and not str(pid).startswith("OWN-")
                and str(proj.get("owner_id", "")) == str(user_id)
            ):
                continue

            if pid:
                # Last-write-wins for same pid; names are informative only
                result[pid] = name or ""

        return jsonify({"projects": result}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# original endpoint (add member to a proj) — disallow for personal projects
@app.route("/add_members/<project_id>", methods=["POST"])
def add_members(project_id):
    try:
        data = request.get_json()
        if not data or "user_ids" not in data or not isinstance(data["user_ids"], list):
            return jsonify({"error": "Missing or invalid user_ids array"}), 400

        user_ids = [str(u) for u in data["user_ids"]]
        query = {"project_id": project_id}

        project = projects.find_one(query)
        if not project:
            return jsonify({"error": "Project not found"}), 404

        # Do not allow adding members to personal projects (align with core Projects service)
        if str(project.get("type", "")).lower() == "personal":
            return jsonify({"error": "Cannot add members to a personal project"}), 400

        current_members = project.get("members", [])
        # Support legacy shapes; coerce existing to strings for comparison
        existing_ids = set(
            [
                m if isinstance(m, str) else str(m.get("user_id", ""))
                for m in current_members
            ]
        )
        new_members = [u for u in user_ids if u and u not in existing_ids]

        if not new_members:
            return jsonify({"message": "No new members to add"}), 200

        projects.update_one(query, {"$addToSet": {"members": {"$each": new_members}}})

        return (
            jsonify(
                {
                    "message": f"Added {len(new_members)} new members",
                    "new_members": new_members,
                }
            ),
            200,
        )
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5769, debug=True)
