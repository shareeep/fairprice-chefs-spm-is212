from flask import Flask, request, jsonify
from flask_cors import CORS
from bson.objectid import ObjectId
from datetime import datetime
import uuid
from connection import get_mongodb_connection

print("🚀 Starting subtasks service...", flush=True)

app = Flask(__name__)
print("⚡ Flask app created", flush=True)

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
client, db, subtasks = get_mongodb_connection()


# helper function to generate unique task idsss
def generate_subtask_id():  # pragma: no cover
    return f"SUB-{uuid.uuid4().hex[:6].upper()}"


# Health check endpoint
@app.route("/health", methods=["GET"])
def health_check():
    print("🩺 Health check requested", flush=True)
    return jsonify({"status": "healthy", "service": "subtasks-api"}), 200


# READ subtasks
@app.route("/get_subtasks/<taskId>", methods=["GET"])
def get_subtasks(taskId):
    try:
        print(f"📥 GET request received for taskId: {taskId}", flush=True)

        if not taskId or not taskId.strip():
            print("❌ Missing taskId parameter", flush=True)
            return jsonify({"error": "Missing taskId parameter"}), 400

        print(f"🔍 Fetching subtasks for taskId: {taskId}", flush=True)

        query = {
            "$or": [
                {"parentTaskId": taskId},
            ]
        }
        print(f"🔎 Executing query: {query}", flush=True)

        user_subtasks = list(subtasks.find(query, {"_id": 0}))

        print(f"📊 Found {len(user_subtasks)} subtasks", flush=True)

        if not user_subtasks:
            print("📭 No subtasks found, returning empty array", flush=True)
            return jsonify([]), 200  # Return empty array instead of error
        return jsonify(user_subtasks)

    except Exception as e:
        print(f"💥 Error in get_subtasks: {str(e)}", flush=True)
        import traceback

        traceback.print_exc()
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500


# CREATE subtask
@app.route("/add_subtask", methods=["POST"])
def add_subtask():
    data = request.get_json()
    required_fields = [
        "parentTaskId",
        "creatorId",
        "ownerId",
        "title",
        "description",
        "priority",
        "assigned_users",
        "due_date",
    ]
    missing_fields = [field for field in required_fields if field not in data]

    if missing_fields:
        return (
            jsonify(
                {
                    "code": 400,
                    "message": f"Missing required fields: {', '.join(missing_fields)}",
                }
            ),
            400,
        )

    data["status"] = "to_do"
    data["datetime_created"] = datetime.now().isoformat()
    data["subtaskId"] = generate_subtask_id()
    subtasks.insert_one(data)
    return jsonify(
        {
            "code": 200,
            "message": "Subtask Successfully Created",
            "inserted_id": data["subtaskId"],
        }
    )


# UPDATE subtask Status
@app.route("/update_subtask_status", methods=["PUT"])
def update_subtask_status():
    try:
        data = request.get_json()
        if "status" not in data or "subtaskId" not in data:
            return jsonify({"error": "missing fields"}), 400

        try:
            query = {"_id": ObjectId(data["subtaskId"])}
        except Exception:
            query = {"subtaskId": data["subtaskId"]}
        result = subtasks.update_one(query, {"$set": {"status": data["status"]}})

        if result.matched_count == 0:
            return jsonify({"error": "Subtask not found"}), 404
        return jsonify({"message": "Subtask status updated successfully"})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# UPDATE subtask details
@app.route("/update_subtask_details", methods=["PATCH"])
def update_subtask_details():
    try:
        data = request.get_json()
        if "subtaskId" not in data:
            return jsonify({"error": "Missing taskId"}), 400

        allowed_fields = [
            "assigned_users",
            "tags",
            "description",
            "priority",
            "title",
            "due_date",
        ]
        update_fields = {
            field: data[field] for field in allowed_fields if field in data
        }
        if not update_fields:
            return jsonify({"error": "No valid fields given"}), 400
        try:
            query = {"_id": ObjectId(data["subtaskId"])}
        except Exception:
            query = {"subtaskId": data["subtaskId"]}
        result = subtasks.update_one(query, {"$set": update_fields})
        if result.matched_count == 0:
            return jsonify({"error": "Subtask not found"}), 404
        return jsonify({"message": "Subtask details updated successfully"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# DELETE subtask
@app.route("/delete_subtask/<subtaskId>", methods=["DELETE"])
def delete_subtask(subtaskId):
    if not subtaskId:
        return jsonify({"error": "Missing subtaskId parameter"}), 400

    result = subtasks.delete_one({"subtaskId": subtaskId})
    if result.deleted_count == 0:
        return jsonify({"error": "No subtask found with that subtaskId"}), 404
    return jsonify({"message": f"Subtask {subtaskId} deleted successfully"}), 200


if __name__ == "__main__":  # pragma: no cover
    # For development only
    print("🔧 Running in development mode", flush=True)
    app.run(host="0.0.0.0", port=5799, debug=True)
else:  # pragma: no cover
    # For production with Gunicorn
    print("🚀 Running in production mode with Gunicorn", flush=True)
    print("✨ Subtasks service is ready!", flush=True)
