import uuid
from datetime import datetime

from bson.errors import InvalidId
from bson.objectid import ObjectId
from connection import get_mongodb_connection
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_socketio import SocketIO

# Import recurring tasks service
from recurring_tasks.recurring_service import (
    initialize_recurring_service,
)


print("🚀 Starting tasks service...", flush=True)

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

socketio = SocketIO(app, cors_allowed_origins="*")
print("🔌 SocketIO initialized", flush=True)

# Initialize MongoDB connection at startup
client, db, tasks, subtasks = get_mongodb_connection()

# Initialize recurring tasks service
recurring_service = initialize_recurring_service(tasks, socketio)


# helper function to generate unique task ids
def generate_task_id():
    return f"TSK-{uuid.uuid4().hex[:6].upper()}"


# Health check endpoint
@app.route("/health", methods=["GET"])
def health_check():
    print("🩺 Health check requested", flush=True)
    return jsonify({"status": "healthy", "service": "tasks-api"}), 200


# READ Tasks
@app.route("/get_tasks/<ownerId>", methods=["GET"])
def get_tasks(ownerId):
    try:
        print(f"📥 GET request received for ownerId: {ownerId}", flush=True)

        if not ownerId:
            print("❌ Missing ownerId parameter", flush=True)
            return jsonify({"error": "Missing ownerId parameter"}), 400

        print(f"🔍 Fetching tasks for ownerId: {ownerId}", flush=True)

        query = {"$or": [{"ownerId": ownerId},{"creatorId": ownerId} ,{"assigned_users": {"$in": [ownerId]}}]}
        print(f"🔎 Executing query: {query}", flush=True)

        user_tasks = list(tasks.find(query, {"_id": 0}))

        print(f"📊 Found {len(user_tasks)} tasks", flush=True)

        if not user_tasks:
            print("📭 No tasks found, returning empty array", flush=True)
            return jsonify([]), 200  # Return empty array instead of error
        return jsonify(user_tasks)

    except Exception as e:
        print(f"💥 Error in get_tasks: {str(e)}", flush=True)
        import traceback

        traceback.print_exc()
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500


@app.route("/get_tasks_for_users", methods=["POST"])
def get_tasks_for_users():
    try:
        payload = request.get_json(silent=True) or {}
        user_ids = payload.get("userIds") or payload.get("user_ids")

        if not isinstance(user_ids, list) or not user_ids:
            return (
                jsonify({"error": "userIds must be a non-empty list"}),
                400,
            )

        # Normalize and deduplicate IDs
        normalized_ids = [uid for uid in {str(uid).strip() for uid in user_ids} if uid]

        if not normalized_ids:
            return jsonify({"tasksByUser": {}, "totalTasks": 0}), 200

        query = {
            "$or": [
                {"ownerId": {"$in": normalized_ids}},
                {"creatorId": {"$in": normalized_ids}},
                {"assigned_users": {"$in": normalized_ids}},
            ]
        }

        print(
            f"🔍 Bulk tasks lookup for users: {normalized_ids} with query: {query}",
            flush=True,
        )

        matched_tasks = list(tasks.find(query, {"_id": 0}))
        print(f"📚 Matched {len(matched_tasks)} tasks across user set", flush=True)

        tasks_by_user = {uid: [] for uid in normalized_ids}

        for task in matched_tasks:
            participants = set()
            owner_id = task.get("ownerId")
            creator_id = task.get("creatorId")
            assigned_users = task.get("assigned_users") or []

            if owner_id:
                participants.add(owner_id)
            if creator_id:
                participants.add(creator_id)
            if isinstance(assigned_users, list):
                participants.update({uid for uid in assigned_users if uid})

            for participant in participants:
                if participant in tasks_by_user:
                    tasks_by_user[participant].append(task)

        return jsonify({
            "tasksByUser": tasks_by_user,
            "totalTasks": len(matched_tasks),
        })

    except Exception as e:
        print(f"💥 Error in get_tasks_for_users: {str(e)}", flush=True)
        import traceback

        traceback.print_exc()
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500


# CREATE Task
@app.route("/add_task", methods=["POST"])
def add_task():
    data = request.get_json()
    required_fields = [
        "creatorId",
        "ownerId",
        "title",
        "description",
        "priority",
        "assigned_users",
        "tags",
        "project",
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

    # Validate recurring task fields if feature is enabled
    if recurring_service and recurring_service.is_enabled():
        is_valid, error_msg = recurring_service.validate_recurring_fields(data)
        if not is_valid:
            return jsonify({"code": 400, "message": error_msg}), 400

        # Add normalized recurring fields
        recurring_fields = recurring_service.prepare_recurring_fields(
            data, is_new_task=True
        )
        data.update(recurring_fields)
    else:
        # Feature disabled - set default values
        data.update(
            {
                "is_recurring": False,
                "recurrence_interval_days": None,
                "recurring_series_id": None,
                "recurring_parent_id": None,
            }
        )

    data["status"] = "to_do"
    data["datetime_created"] = datetime.now().isoformat()
    data["taskId"] = generate_task_id()
    result = tasks.insert_one(data)
    emit_data = data.copy()
    emit_data["_id"] = str(result.inserted_id)
    socketio.emit("task_created", emit_data)
    return jsonify(
        {
            "code": 200,
            "message": "Task Successfully Created",
            "inserted_id": data["taskId"],
        }
    )


# UPDATE Task Status
@app.route("/update_task_status", methods=["PUT"])
def update_task_status():
    try:
        data = request.get_json()
        if "status" not in data or "taskId" not in data:
            return jsonify({"error": "missing fields"}), 400

        # Get task before updating (to check if recurring)
        try:
            query = {"_id": ObjectId(data["taskId"])}
        except (InvalidId, TypeError):
            query = {"taskId": data["taskId"]}

        task = tasks.find_one(query)

        result = tasks.update_one(query, {"$set": {"status": data["status"]}})

        if result.matched_count == 0:
            return jsonify({"error": "Task not found"}), 404

        # Create next recurring task if needed (STANDALONE - won't break if fails)
        if data["status"] == "done" and task:
            if recurring_service and recurring_service.is_enabled():
                if recurring_service.should_create_next_task(task):
                    # This is non-blocking and fails gracefully
                    recurring_service.create_next_task(task)

        socketio.emit(
            "task_moved", {"taskId": data["taskId"], "status": data["status"]}
        )
        return jsonify({"message": "Task status updated successfully"})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# UPDATE other details
@app.route("/update_task_details", methods=["PATCH"])
def update_task_details():
    try:
        data = request.get_json()
        if "taskId" not in data:
            return jsonify({"error": "Missing taskId"}), 400
            
        allowed_fields = ['assigned_users', 'tags', 'description', 'priority', 'title', 'project', 'due_date', 'ownerId']
        update_fields = {field: data[field] for field in allowed_fields if field in data}
        if not update_fields:
            return jsonify({"error": "No valid fields given"}), 400
        try:
            query = {"_id": ObjectId(data["taskId"])}
        except (InvalidId, TypeError):
            query = {"taskId": data["taskId"]}
        result = tasks.update_one(query, {"$set": update_fields})
        if result.matched_count == 0:
            return jsonify({"error": "Task not found"}), 404
        emit_data = {"taskId": data["taskId"], **update_fields}
        socketio.emit("task_updated", emit_data)
        return jsonify({"message": "Task details updated successfully"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# DELETE Task
@app.route("/delete_task/<taskId>", methods=["DELETE"])
def delete_task(taskId):
    if not taskId:
        return jsonify({"error": "Missing taskId parameter"}), 400

    result = tasks.delete_one({"taskId": taskId})
    if result.deleted_count == 0:
        return jsonify({"error": "No task found with that taskId"}), 404
    subtask_query = {"parentTaskId": taskId}
    subtask_result = subtasks.delete_many(subtask_query)
    deleted_subtasks = subtask_result.deleted_count
    socketio.emit("task_deleted", {"taskId": taskId})
    return (
        jsonify(
            {
                "message": f"Task {taskId} deleted successfully",
                "deleted_subtasks": deleted_subtasks,
            }
        ),
        200,
    )


@app.route("/get_task_users/<taskId>/<currentUserId>", methods=["GET"])
def get_task_users(taskId, currentUserId):
    try:
        print(
            f"📥 GET request received for taskId: {taskId}, currentUserId: {currentUserId}",
            flush=True,
        )

        if not taskId or not currentUserId:
            return jsonify({"error": "Missing required parameters"}), 400

        # Find the task by its taskId
        task = tasks.find_one(
            {"taskId": taskId},
            {"_id": 0, "ownerId": 1, "creatorId": 1, "assigned_users": 1},
        )

        if not task:
            print("❌ Task not found", flush=True)
            return jsonify({"error": "Task not found"}), 404

        print(f"📄 Found task: {task}", flush=True)

        # Collect IDs (owner, creator, assigned users)
        user_ids = set()

        if "ownerId" in task and task["ownerId"] != currentUserId:
            user_ids.add(task["ownerId"])

        if "creatorId" in task and task["creatorId"] != currentUserId:
            user_ids.add(task["creatorId"])

        if "assigned_users" in task and isinstance(task["assigned_users"], list):
            for uid in task["assigned_users"]:
                if uid != currentUserId:
                    user_ids.add(uid)

        user_ids.add(currentUserId)

        print(
            f"👥 Unique user IDs involved: {list(user_ids)}",
            flush=True,
        )

        return jsonify({"task_users": list(user_ids)}), 200

    except Exception as e:
        print(f"💥 Error in get_task_users: {str(e)}", flush=True)
        import traceback

        traceback.print_exc()
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500


@app.route("/get_due_date/<taskId>", methods=["GET"])
def get_due_date(taskId):
    try:
        print(f"taskId: {taskId}", flush=True)

        if not taskId:
            return jsonify({"error": "Missing taskId parameter"}), 400

        task = tasks.find_one(
            {"taskId": taskId},
            {"_id": 0, "due_date": 1},
        )

        if not task:
            print("Task not found", flush=True)
            return jsonify({"error": "Task not found"}), 404

        due_date = task.get("due_date", "")
        print(f"Found due_date: {due_date}", flush=True)

        return jsonify({"due_date": due_date}), 200

    except Exception as e:
        print(f"Error in get_due_date: {str(e)}", flush=True)
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500


if __name__ == "__main__":
    # For development only
    print("🔧 Running in development mode", flush=True)
    socketio.run(app, host="0.0.0.0", port=5702, debug=True, allow_unsafe_werkzeug=True)
else:
    # For production with Gunicorn
    print("🚀 Running in production mode with Gunicorn", flush=True)
    print("✨ Tasks service is ready!", flush=True)
