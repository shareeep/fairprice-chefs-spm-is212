from flask import Flask, request, jsonify
from flask_cors import CORS
from pymongo import MongoClient
from bson.objectid import ObjectId
from dotenv import load_dotenv
import os

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

load_dotenv()
uri = os.getenv("MONGODB_URI")

client = MongoClient(uri)
db = client["fairprice_db"]
projects = db["projects"]


#get all proj names n id of user
@app.route("/projects/by-user/<user_id>", methods=["GET"])
def get_projects_by_user(user_id):
    try:
        cursor = projects.find({
            "$and": [
                {"deleted": False},
            {
            "$or": [
                {"owner_id": user_id},
                {"members": user_id}
            ]
        }]})

        result = {}
        for proj in cursor:
            pid = proj.get("project_id")
            name = proj.get("name", "")
            if pid: 
                result[pid] = name

        return jsonify({"projects": result}), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500


#original endpoint hereee (add member to a proj)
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

        current_members = project.get("members", [])
        new_members = [u for u in user_ids if u not in current_members]

        if not new_members:
            return jsonify({"message": "No new members to add"}), 200

        projects.update_one(
            query,
            {"$addToSet": {"members": {"$each": new_members}}}
        )

        return jsonify({
            "message": f"Added {len(new_members)} new members",
            "new_members": new_members
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500



if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5769, debug=True)
