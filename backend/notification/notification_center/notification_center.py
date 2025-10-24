import os
import sys
import uuid
from pymongo import MongoClient
from dotenv import load_dotenv
from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime

load_dotenv()

print("Starting notification center service...", flush=True)

app = Flask(__name__)
print("Flask app created", flush=True)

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
print("CORS configured", flush=True)

def init_mongodb():
    print("Initializing MongoDB connection...", flush=True)
    
    mongodb_uri = os.getenv("MONGODB_URI")
    mongodb_db = os.getenv("MONGODB_DB", "fairprice_db")
    
    if not mongodb_uri:
        raise ValueError("MONGODB_URI environment variable is required but not set")
    
    print(f"MongoDB database: {mongodb_db}", flush=True)
    
    connection_attempts = [
        {
            "name": "Standard SRV configuration",
            "config": {
                "serverSelectionTimeoutMS": 5000,
                "connectTimeoutMS": 5000,
                "socketTimeoutMS": 5000,
                "maxPoolSize": 10,
                "retryWrites": True,
            },
        },
        {
            "name": "Fallback with basic configuration",
            "config": {
                "serverSelectionTimeoutMS": 3000,
                "connectTimeoutMS": 3000,
                "maxPoolSize": 5,
            },
        },
    ]
    
    for attempt in connection_attempts:
        try:
            print(f"Trying {attempt['name']}...", flush=True)
            
            client = MongoClient(mongodb_uri, **attempt["config"])
            db = client[mongodb_db]
            notifications = db["notifications"]
            
            client.admin.command("ping")
            print(f"Successfully connected to MongoDB using {attempt['name']}!", flush=True)
            
            return client, db, notifications
            
        except Exception as e:
            print(f"{attempt['name']} failed: {str(e)[:100]}...", flush=True)
            continue
    
    raise ConnectionError("Failed to connect to MongoDB after all attempts")

def get_mongodb_connection():
    try:
        return init_mongodb()
    except Exception as e:
        print(f"Critical MongoDB connection error: {e}", flush=True)
        sys.exit(1)

client, db, notifications = get_mongodb_connection()

@app.route("/health", methods=["GET"])
def health_check():
    print("Health check requested", flush=True)
    return jsonify({"status": "healthy", "service": "notification-center-api"}), 200

@app.route("/notifications/<user_id>", methods=["GET"])
def get_user_notifications(user_id):
    try:
        print(f"GET request received for user_id: {user_id}", flush=True)
        
        if not user_id:
            return jsonify({"error": "Missing user_id parameter"}), 400
        
        query = {
            "$or": [
                {"users": {"$in": [user_id]}},
                {"users_involved": {"$in": [user_id]}},
                {"mentioned_users": {"$in": [user_id]}}
            ],
            "isRead": False
        }
        
        print(f"Executing query: {query}", flush=True)
        
        user_notifications = list(notifications.find(query, {"_id": 0}).sort("createdAt", -1))
        
        print(f"Found {len(user_notifications)} notifications", flush=True)
        
        task_notifications = []
        comment_notifications = []
        
        for notification in user_notifications:
            if notification.get("changeType") in ["status_change", "new_task", "owner_change", "task_deleted"]:
                task_notifications.append(notification)
            elif notification.get("changeType") in ["new_comment", "mention"]:
                comment_notifications.append(notification)
        
        return jsonify({
            "task_notifications": task_notifications,
            "comment_notifications": comment_notifications,
            "total": len(user_notifications)
        }), 200
        
    except Exception as e:
        print(f"Error in get_user_notifications: {str(e)}", flush=True)
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500

@app.route("/notifications/<user_id>/read", methods=["GET"])
def get_read_notifications(user_id):
    try:
        print(f"GET request received for read notifications user_id: {user_id}", flush=True)
        
        if not user_id:
            return jsonify({"error": "Missing user_id parameter"}), 400
        
        query = {
            "$or": [
                {"users": {"$in": [user_id]}},
                {"users_involved": {"$in": [user_id]}},
                {"mentioned_users": {"$in": [user_id]}}
            ],
            "isRead": True
        }
        
        print(f"Executing query for read notifications: {query}", flush=True)
        
        read_notifications = list(notifications.find(query, {"_id": 0}).sort("createdAt", -1))
        
        print(f"Found {len(read_notifications)} read notifications", flush=True)
        
        task_notifications = []
        comment_notifications = []
        
        for notification in read_notifications:
            if notification.get("changeType") in ["status_change", "new_task", "owner_change", "task_deleted"]:
                task_notifications.append(notification)
            elif notification.get("changeType") in ["new_comment", "mention"]:
                comment_notifications.append(notification)
        
        return jsonify({
            "task_notifications": task_notifications,
            "comment_notifications": comment_notifications,
            "total": len(read_notifications)
        }), 200
        
    except Exception as e:
        print(f"Error in get_read_notifications: {str(e)}", flush=True)
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500

@app.route("/notifications/mark-read", methods=["POST"])
def mark_notification_read():
    try:
        data = request.get_json()
        
        if not data or "notificationId" not in data:
            return jsonify({"error": "Missing notificationId"}), 400
        
        notification_id = data["notificationId"]
        
        result = notifications.update_one(
            {"notificationId": notification_id},
            {"$set": {"isRead": True, "updatedAt": datetime.utcnow().isoformat()}}
        )
        
        if result.matched_count == 0:
            return jsonify({"error": "Notification not found"}), 404
        
        print(f"Marked notification {notification_id} as read", flush=True)
        
        return jsonify({"message": "Notification marked as read"}), 200
        
    except Exception as e:
        print(f"Error in mark_notification_read: {str(e)}", flush=True)
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500

if __name__ == "__main__":
    print("Running in development mode", flush=True)
    app.run(host="0.0.0.0", port=5958, debug=True)
else:
    print("Running in production mode with Gunicorn", flush=True)
    print("Notification center service is ready!", flush=True)
