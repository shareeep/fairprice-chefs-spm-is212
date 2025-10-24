from flask import Flask, Response, request, jsonify
from flask_cors import CORS
from pymongo import MongoClient
from pymongo.errors import PyMongoError
from dotenv import load_dotenv
from datetime import datetime
import os
import threading
import json
import queue
import uuid

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

load_dotenv()
uri = os.getenv("MONGODB_URI")
client = MongoClient(uri)
db = client["fairprice_db"]
notifications = db["notifications"]
tasks = db["tasks"]
notification_settings = db["notification_settings"]

user_queues = {}
user_queues_lock = threading.Lock()
processed_ids = set()

def is_inapp_allowed(project_id: str) -> bool:
    """
    Check notification_settings for the project to determine if in-app (toast)
    comments notifications are allowed. Default allow when no document exists.
    """
    try:
        if not project_id:
            return False
        settings = notification_settings.find_one({"project_id": project_id})
        if not settings:
            return True
        return bool(settings.get("allowInAppComments", False))
    except Exception as e:
        print(f"⚠️ Failed checking in-app comments setting for project {project_id}: {str(e)}")
        return False

@app.route("/health")
def health_check():
    with user_queues_lock:
        active_users = len(user_queues)
    return jsonify({
        "status": "healthy",
        "service": "comments-notification-listener-sse",
        "active_users": active_users
    }), 200

@app.route("/comments/stream/<user_id>")
def comments_stream(user_id):
    print(f"✅ User {user_id} connected to Comments SSE stream")

    def event_stream():
        message_queue = queue.Queue(maxsize=50)
        with user_queues_lock:
            user_queues[user_id] = message_queue

        try:
            yield f"data: {json.dumps({'type': 'connected', 'userId': user_id})}\n\n"

            while True:
                try:
                    payload = message_queue.get(timeout=5000000)
                    project_id = payload.get('projectId', '')
                    if is_inapp_allowed(project_id):
                        yield f"data: {json.dumps(payload)}\n\n"
                        print(f"✅ Sent comment event to user {user_id}")
                except queue.Empty:
                    yield f": heartbeat\n\n"
        except GeneratorExit:
            print(f"❌ User {user_id} disconnected from Comments SSE stream")
        finally:
            with user_queues_lock:
                if user_id in user_queues:
                    del user_queues[user_id]

    return Response(
        event_stream(),
        mimetype='text/event-stream',
        headers={
            'Cache-Control': 'no-cache',
            'X-Accel-Buffering': 'no',
            'Connection': 'keep-alive'
        }
    )

def _resolve_project_id_from_task(task_id: str) -> str:
    try:
        task_doc = tasks.find_one({"taskId": task_id}) or tasks.find_one({"task_id": task_id})
        if not task_doc:
            return ""
        return task_doc.get('project', '')
    except Exception:
        return ""

def watch_comment_notifications():
    try:
        pipeline = [
            {
                "$match": {
                    "operationType": "insert",
                    "fullDocument.changeType": {"$in": ["new_comment", "mention"]}
                }
            }
        ]

        print("Starting MongoDB change stream watcher for comments...")

        with notifications.watch(pipeline, full_document='updateLookup') as stream:
            print("Notifications Collection Watching (comments)")


            for change in stream:
                if change.get('operationType') != 'insert':
                    continue

                doc = change.get('fullDocument', {})
                if not doc:
                    continue

                doc_id = str(doc.get('_id'))
                if doc_id in processed_ids:
                    continue
                processed_ids.add(doc_id)
                if len(processed_ids) > 2000:
                    processed_ids.clear()

                change_type = doc.get('changeType')
                task_id = doc.get('taskId', '')
                commenter_id = doc.get('commenter_id', '')
                mentioned_users = doc.get('mentioned_users', []) or []
                users_involved = doc.get('users_involved', []) or []
                created_at = doc.get('created_at')
                text = doc.get('text', '')
                notification_id = doc.get('notificationId', f"NOTIF-{uuid.uuid4().hex[:8].upper()}")

                # Determine project for settings filtering
                project_id = _resolve_project_id_from_task(task_id)
                if not is_inapp_allowed(project_id):
                    print(f"   🚫 In-app comments disabled for project {project_id}; skipping")
                    continue

                target_user_ids = []
                if change_type == 'new_comment':
                    target_user_ids = list({uid for uid in users_involved if uid})
                elif change_type == 'mention':
                    target_user_ids = [u.get('user_id') for u in mentioned_users if isinstance(u, dict) and u.get('user_id')]

                payload = {
                    'notificationId': notification_id,
                    'type': change_type, 
                    'taskId': task_id,
                    'commenterId': commenter_id,
                    'text': text,
                    'createdAt': created_at,
                    'projectId': project_id,
                }

                sent_count = 0
                with user_queues_lock:
                    for uid in target_user_ids:
                        if uid in user_queues:
                            try:
                                user_queues[uid].put_nowait(payload)
                                sent_count += 1
                            except queue.Full:
                                print(f"Queue full for user {uid}")
                        else:
                            # not connected
                            pass
                print(f"Comments SSE: queued {sent_count}/{len(target_user_ids)} for {change_type}")

    except PyMongoError as e:
        print(f"MongoDB Watch error (comments): {str(e)}")
    except Exception as e:
        print(f" Unexpected error in watch_comment_notifications: {str(e)}")

def start_comment_watcher():
    watcher = threading.Thread(target=watch_comment_notifications, daemon=True)
    watcher.start()

if __name__ == "__main__":
    start_comment_watcher()
    print("Starting Comments Notification Listener Service (SSE)")
    print("=" * 60 + "\n")
    app.run(host="0.0.0.0", port=5954, debug=True, threaded=True)


