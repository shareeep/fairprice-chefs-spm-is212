from flask import Flask, request, jsonify
from flask_cors import CORS
from pymongo import MongoClient
from dotenv import load_dotenv
from datetime import datetime
import os

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

load_dotenv()
uri = os.getenv("MONGODB_URI")
client = MongoClient(uri)
db = client["fairprice_db"]
notification_settings = db["notification_settings"]
##For myself: the endpoint to insert doc into notification settings after creating proj is in project_service.py under its 
##create project endpoint!!
@app.route("/health")
def health():
    return jsonify({"status": "healthy", "service": "notification-settings"}), 200

@app.route("/settings/<user_id>", methods=["GET"])
def get_settings(user_id):
    try:
        settings = list(notification_settings.find({"owner_id": user_id}))
        for s in settings:
            s["_id"] = str(s["_id"])
        return jsonify({"settings": settings}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/settings/<user_id>", methods=["PATCH"])
def update_settings(user_id):
    try:
        payload = request.json or {}
        project_id = payload.get("project_id")
        updates = {k: v for k, v in payload.items() if k in [
            "allowEmailTask", "allowInAppTask", "allowEmailDeadline", "allowInAppDeadline",
            "allowEmailComments", "allowInAppComments"
        ]}
        if not project_id or not updates:
            return jsonify({"error": "project_id and at least one flag are required"}), 400

        result = notification_settings.update_one(
            {"owner_id": user_id, "project_id": project_id},
            {"$set": {**updates, "updated_at": datetime.utcnow()}},
            upsert=True
        )

        return jsonify({
            "matched": result.matched_count,
            "modified": result.modified_count,
            "upserted_id": str(result.upserted_id) if result.upserted_id else None
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5956, debug=True)


