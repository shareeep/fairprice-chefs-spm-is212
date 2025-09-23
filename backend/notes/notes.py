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
notes = db['notes']
tasks = db['tasks']

def generate_note_id():
    return f"NTE-{uuid.uuid4().hex[:6].upper()}"
  

#READ Notes (get notes for a task)
@app.route('/get_notes/<taskId>', methods=['GET'])
def get_notes(taskId):
    if not taskId:
        return jsonify({'error': 'Missing ownerId parameter'}), 400
    task = tasks.find_one({"taskId": taskId})
    if not task:
        return jsonify({'error': f'Task with taskId {taskId} not found'}), 404
    task_notes = list(notes.find({"taskId": taskId}, {"_id": 0}))
    return jsonify(task_notes)

#CREATE Note
@app.route('/add_note', methods=['POST'])
def add_note():
    data = request.get_json()
    required_fields = [
    'taskId',
    'noteId',
    'creatorId',
    'ownerId',
    'content',
    #'file_url', //optional, looking at using uploadThing for file storage and upload, mongodb will j link to the file url
    #'tagged_users', //optional, prob a array of userIds but not sure about frontend implementation
]
    missing_fields = [field for field in required_fields if field not in data]
    
    if missing_fields:
        return jsonify({
            "code": 400,
            "message": f"Missing required fields: {', '.join(missing_fields)}"
        }), 400
 
    data['datetime_created'] = datetime.now().isoformat()
    data['noteId'] = generate_note_id()
    result = notes.insert_one(data)
    emit_data = data.copy()
    emit_data['_id'] = str(result.inserted_id)
    socketio.emit("note_created", emit_data)
    return jsonify({
        "code": 200,
        "message": "Note Successfully Created",
        "inserted_id": data["noteId"]
    })