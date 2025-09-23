from flask import Flask, request, jsonify
from flask_socketio import SocketIO
from flask_cors import CORS
from pymongo import MongoClient
from bson.json_util import dumps
from bson.objectid import ObjectId
from datetime import datetime
import json
from dotenv import load_dotenv
import os
import uuid


app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})
socketio = SocketIO(app, cors_allowed_origins="*")
load_dotenv()
uri = os.getenv("MONGODBURI")
client = MongoClient(uri)
db = client['fairprice_db']
tasks = db['tasks']

#helper function to generate unique task idsss
def generate_task_id():
    return f"TSK-{uuid.uuid4().hex[:6].upper()}"

#READ Tasks
@app.route('/get_tasks/<ownerId>', methods=['GET'])
def get_tasks(ownerId):
    if not ownerId:
        return jsonify({'error': 'Missing ownerId parameter'}), 400
    query = {
        "$or": [
            {"ownerId": ownerId},
            {"assigned_users": {"$in": [ownerId]}}
        ]
    }
    user_tasks = list(tasks.find(query, {"_id": 0}))
    if not user_tasks:
        return jsonify({'error': 'No tasks found for this user'}), 404
    return jsonify(user_tasks)

#CREATE Task
@app.route('/add_task', methods=['POST'])
def add_task():
    data = request.get_json()
    required_fields = [
    'creatorId',
    'ownerId',
    'title',
    'description',
    'priority',
    'assigned_users',
    'tags',
    'project',
    'due_date'
]
    missing_fields = [field for field in required_fields if field not in data]
    
    if missing_fields:
        return jsonify({
            "code": 400,
            "message": f"Missing required fields: {', '.join(missing_fields)}"
        }), 400
 
    data['status'] = 'to_do'
    data['datetime_created'] = datetime.now().isoformat()
    data['taskId'] = generate_task_id()
    result = tasks.insert_one(data)
    emit_data = data.copy()
    emit_data['_id'] = str(result.inserted_id)
    socketio.emit("task_created", emit_data)
    return jsonify({
        "code": 200,
        "message": "Task Successfully Created",
        "inserted_id": data["taskId"]
    })

#UPDATE Task Status
@app.route('/update_task_status', methods=['PUT'])
def update_task_status():
    try:
        data = request.get_json()
        if 'status' not in data or 'taskId' not in data:
            return jsonify({"error": "missing fields"}), 400
        try:
                query = {"_id": ObjectId(data["taskId"])}
        except:
                query = {"taskId": data["taskId"]} 
        result = tasks.update_one(
            query,
            {"$set": {"status": data['status']}}
        )
     
        if result.matched_count == 0:
            return jsonify({"error": "Task not found"}), 404

        socketio.emit("task_moved", {
    "taskId": data["taskId"],
    "status": data["status"]
})    
        return jsonify({"message": "Task status updated successfully"})
    
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
#UPDATE other details
@app.route('/update_task_details', methods=['PATCH'])
def update_task_details():
    try:
        data = request.get_json()
        if 'taskId' not in data:
            return jsonify({"error": "Missing taskId"}), 400
        allowed_fields = ['assigned_users', 'tags', 'description', 'priority', 'title', 'project', 'due_date']
        update_fields = {field: data[field] for field in allowed_fields if field in data}
        if not update_fields:
            return jsonify({"error": "No valid fields given"}), 400
        try:
            query = {"_id": ObjectId(data["taskId"])}
        except:
            query = {"taskId": data["taskId"]}
        result = tasks.update_one(query, {"$set": update_fields})
        if result.matched_count == 0:
            return jsonify({"error": "Task not found"}), 404
        emit_data = {"taskId": data["taskId"], **update_fields}
        socketio.emit("task_updated", emit_data)
        return jsonify({"message": "Task details updated successfully"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


#DELETE Task
@app.route('/delete_task/<taskId>', methods=['DELETE'])
def delete_task(taskId):
    if not taskId:
        return jsonify({'error': 'Missing taskId parameter'}), 400
    result = tasks.delete_one({'taskId': taskId})
    if result.deleted_count == 0:
        return jsonify({'error': 'No task found with that taskId'}), 404
    socketio.emit("task_deleted", {"taskId": taskId})
    return jsonify({'message': f'Task {taskId} deleted successfully'}), 200


if __name__ == '__main__':
    socketio.run(app, host='0.0.0.0', port=5702, debug=True)