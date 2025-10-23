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
import time

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

load_dotenv()
uri = os.getenv("MONGODB_URI")
client = MongoClient(uri)
db = client["fairprice_db"]
notifications = db["notifications"]
notification_settings = db["notification_settings"]

user_queues = {}
user_queues_lock = threading.Lock()
processed_notifications = set()

def is_inapp_allowed(project_id: str) -> bool:
    """
    Check notification_settings for the project to determine if in-app (toast) task
    notifications are allowed. Default allow when no document is found (will be tightened later).
    """
    try:
        if not project_id:
            return False
        settings = notification_settings.find_one({"project_id": project_id})
        if not settings:
            return True  # Default allow when no settings document exists, i will edit once we standardise
        return bool(settings.get("allowInAppTask", False))
    except Exception as e:
        print(f"⚠️ Failed checking in-app setting for project {project_id}: {str(e)}")
        return False

@app.route("/health")
def health_check():
    """Health check endpoint"""
    with user_queues_lock:
        active_users = len(user_queues)
    
    return jsonify({
        "status": "healthy",
        "service": "notification-listener-sse",
        "active_users": active_users
    }), 200

@app.route("/debug/users")
def debug_users():
    """Debug endpoint to see connected users"""
    with user_queues_lock:
        connected_users = list(user_queues.keys())
    
    return jsonify({
        "active_users": connected_users,
        "count": len(connected_users)
    }), 200

@app.route("/notifications/stream/<user_id>")
def notification_stream(user_id):
    """
    SSE endpoint for real-time notifications
    Usage: GET /notifications/stream/{user_id}
    """
    print(f"✅ User {user_id} connected to SSE stream")
    
    def event_stream():
        message_queue = queue.Queue(maxsize=50)
        
        with user_queues_lock:
            user_queues[user_id] = message_queue
        
        try:
            yield f"data: {json.dumps({'type': 'connected', 'userId': user_id})}\n\n"
            
            unread = list(notifications.find({
                'users': user_id,
                'isRead': False
            }).sort('createdAt', -1).limit(20))

            if unread:
                filtered_unread = []
                for notif in unread:
                    project_id = notif.get('projectId', '')
                    if not is_inapp_allowed(project_id):
                        print(f"   🚫 Skipping unread notification {notif.get('notificationId')} due to in-app disabled for project {project_id}")
                        continue
                    notif['_id'] = str(notif['_id'])
                    notif['createdAt'] = notif['createdAt'].isoformat() if isinstance(notif['createdAt'], datetime) else str(notif['createdAt'])
                    notif['updatedAt'] = notif['updatedAt'].isoformat() if isinstance(notif['updatedAt'], datetime) else str(notif['updatedAt'])
                    filtered_unread.append(notif)

                if filtered_unread:
                    yield f"data: {json.dumps({'type': 'unread_notifications', 'notifications': filtered_unread})}\n\n"
                    print(f"📬 Sent {len(filtered_unread)} unread notifications to user {user_id}")
            
            # Keep connection alive and send new notifications
            while True:
                try:
                    notification = message_queue.get(timeout=5000000)
                    project_id = notification.get('projectId', '')
                    print(is_inapp_allowed(project_id))
                    if is_inapp_allowed(project_id):
                        yield f"data: {json.dumps({'type': 'new_notification', 'notification': notification})}\n\n"
                        print(f"✅ Sent notification to user {user_id}")                    
                except queue.Empty:
                    yield f": heartbeat\n\n"
                    
        except GeneratorExit:
            print(f"❌ User {user_id} disconnected from SSE stream")
        finally:
            # Clean up user queue on disconnect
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

@app.route("/notifications/mark-read", methods=['POST'])
def mark_notification_read():
    """
    Mark a notification as read
    POST body: { "notificationId": "NOTIF-XXX" }
    """
    data = request.json
    notification_id = data.get('notificationId')
    
    if not notification_id:
        return jsonify({"error": "notificationId is required"}), 400
    
    try:
        result = notifications.update_one(
            {'notificationId': notification_id},
            {'$set': {'isRead': True, 'updatedAt': datetime.utcnow()}}
        )
        
        if result.modified_count > 0:
            print(f"✅ Notification {notification_id} marked as read")
            return jsonify({"success": True, "notificationId": notification_id}), 200
        else:
            return jsonify({"success": False, "message": "Notification not found"}), 404
            
    except Exception as e:
        print(f"❌ Error marking notification as read: {str(e)}")
        return jsonify({"error": str(e)}), 500

def watch_notifications():
    """Watch the notifications collection for new inserts"""
    try:
        pipeline = [
            {
                "$match": {
                    "operationType": "insert"
                }
            }
        ]
        
        print("🔍 Starting MongoDB change stream watcher...")
        
        with notifications.watch(pipeline, full_document='updateLookup') as stream:
            print("📢 Notifications Collection Active and Watching")
            print("=" * 60)
            
            for change in stream:
                if change['operationType'] == 'insert':
                    notification = change['fullDocument']
                    notification_id = notification.get('notificationId')
                    
                    # Prevent duplicate processing
                    if notification_id in processed_notifications:
                        print(f"⏭️ Skipping duplicate notification: {notification_id}")
                        continue
                    
                    processed_notifications.add(notification_id)
                    
                    # Clean up old processed IDs (keep last 1000)
                    if len(processed_notifications) > 1000:
                        processed_notifications.clear()
                    
                    affected_users = notification.get('users', [])
                    project_id = notification.get('projectId', '')
                    
                    # Convert datetime objects to ISO format strings
                    if isinstance(notification.get('createdAt'), datetime):
                        notification['createdAt'] = notification['createdAt'].isoformat()
                    if isinstance(notification.get('updatedAt'), datetime):
                        notification['updatedAt'] = notification['updatedAt'].isoformat()
                    
                    # Convert ObjectId to string
                    notification['_id'] = str(notification['_id'])
                    
                    print(f"\n🔔 New notification detected: {notification_id}")
                    print(f"   Type: {notification.get('changeType')}")
                    print(f"   Task: {notification.get('taskName')} ({notification.get('taskId')})")
                    print(f"   Affected users: {affected_users}")
                    
                    # Send notification to all affected users who are connected
                    if not is_inapp_allowed(project_id):
                        print(f"   🚫 In-app notifications disabled for project {project_id}; skipping enqueue")
                        continue
                    sent_count = 0
                    with user_queues_lock:
                        connected_users = list(user_queues.keys())
                        print(f"   Connected users: {connected_users}")
                        
                        for user_id in affected_users:
                            if user_id in user_queues:
                                try:
                                    user_queues[user_id].put_nowait(notification)
                                    sent_count += 1
                                    print(f"   ✅ Queued for user {user_id}")
                                except queue.Full:
                                    print(f"   ⚠️ Queue full for user {user_id}")
                            else:
                                print(f"   ℹ️ User {user_id} not connected")
                    
                    print(f"   📊 Summary: {sent_count}/{len(affected_users)} notifications queued")
                    print("-" * 60)
                    
    except PyMongoError as e:
        print(f"MongoDB Watch error: {str(e)}")
    except Exception as e:
        print(f" Unexpected error in watch_notifications: {str(e)}")

def start_notification_watcher():
    """Start the notification watcher in a separate thread"""
    watcher_thread = threading.Thread(target=watch_notifications, daemon=True)
    watcher_thread.start()


if __name__ == "__main__":
    start_notification_watcher()
    print("Starting Notification Listener Service (SSE)")
    print("=" * 60 + "\n")
    
    app.run(host="0.0.0.0", port=5953, debug=True, threaded=True)