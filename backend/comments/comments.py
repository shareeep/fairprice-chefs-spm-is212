from flask import Flask, request, jsonify
from flask_socketio import SocketIO
from flask_cors import CORS
from datetime import datetime
import uuid
from connection import get_mongodb_connection

print("🚀 Starting comments service...", flush=True)

app = Flask(__name__)
print("⚡ Flask app created", flush=True)

CORS(
    app,
    resources={
        r"/*": {
            "origins": ["http://localhost:5173", "http://localhost:3000", "*"],
            "methods": ["GET", "POST", "DELETE", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization"],
        }
    },
)
print("🌐 CORS configured", flush=True)

socketio = SocketIO(app, cors_allowed_origins="*")
print("🔌 SocketIO initialized", flush=True)

# Initialize MongoDB connection at startup
client, db, comments = get_mongodb_connection()


# Helper function to generate unique comment IDs
def generate_comment_id():  # pragma: no cover
    """Generate unique comment ID in format CMT-XXXXXX"""
    return f"CMT-{uuid.uuid4().hex[:6].upper()}"


# Health check endpoint
@app.route("/health", methods=["GET"])  # pragma: no cover
def health_check():  # pragma: no cover
    """Health check endpoint"""
    print("🩺 Health check requested", flush=True)
    return jsonify({"status": "healthy", "service": "comments-api"}), 200


# GET comments for a task (paginated)
@app.route("/tasks/<task_id>/comments", methods=["GET"])  # pragma: no cover
def get_comments(task_id):  # pragma: no cover
    """
    Get comments for a specific task with pagination
    Query params: page (default 1), limit (default 10)
    """
    try:
        print(f"📥 GET request received for task_id: {task_id}", flush=True)

        if not task_id:  # pragma: no cover
            print("❌ Missing task_id parameter", flush=True)  # pragma: no cover
            return (
                jsonify({"error": "Missing task_id parameter"}),
                400,
            )  # pragma: no cover

        # Get pagination params
        page = int(request.args.get("page", 1))
        limit = int(request.args.get("limit", 10))

        # Ensure valid pagination values
        page = max(1, page)
        limit = max(1, min(limit, 50))  # Cap at 50 per page

        skip = (page - 1) * limit

        print(
            f"🔍 Fetching comments for task_id: {task_id}, page: {page}, limit: {limit}",
            flush=True,
        )

        # Get total count
        total = comments.count_documents({"task_id": task_id})

        # Fetch comments sorted by created_at (newest first)
        query = {"task_id": task_id}
        comment_list = list(
            comments.find(query, {"_id": 0})
            .sort("created_at", -1)
            .skip(skip)
            .limit(limit)
        )

        # Convert MongoDB Timestamp/datetime to ISO string for JSON serialization
        print(
            f"🔧 Converting timestamps for {len(comment_list)} comments...", flush=True
        )
        for comment in comment_list:

            if "created_at" in comment:
                created_at_value = comment["created_at"]
                print(
                    f"   Comment created_at type: {type(created_at_value)}", flush=True
                )

                # If it's already a string, keep it
                if isinstance(created_at_value, str):
                    print(f"   ℹ️ Already a string: {created_at_value}", flush=True)
                # If it has isoformat (datetime object), convert it
                elif hasattr(created_at_value, "isoformat"):
                    iso_string = created_at_value.isoformat()
                    # Remove timezone info and add Z for UTC
                    if "+" in iso_string or iso_string.endswith("Z"):
                        iso_string = iso_string.split("+")[0].split("Z")[0]
                    comment["created_at"] = iso_string + "Z"
                    print(
                        f"   ✅ Converted datetime to: {comment['created_at']}",
                        flush=True,
                    )
                # If it's a MongoDB Timestamp, convert to datetime first
                elif hasattr(created_at_value, "as_datetime"):
                    dt = created_at_value.as_datetime()
                    iso_string = dt.isoformat()
                    # Remove timezone info and add Z for UTC
                    if "+" in iso_string or iso_string.endswith("Z"):
                        iso_string = iso_string.split("+")[0].split("Z")[0]
                    comment["created_at"] = iso_string + "Z"
                    print(
                        f"   ✅ Converted Timestamp to: {comment['created_at']}",
                        flush=True,
                    )
                # Fallback: convert to string
                else:
                    comment["created_at"] = str(created_at_value)
                    print(
                        f"   ⚠️ Fallback string conversion: {comment['created_at']}",
                        flush=True,
                    )

        total_pages = (total + limit - 1) // limit  # Ceiling division
        has_more = page < total_pages

        print(f"📊 Found {len(comment_list)} comments (total: {total})", flush=True)

        return (
            jsonify(
                {
                    "comments": comment_list,
                    "pagination": {
                        "page": page,
                        "limit": limit,
                        "total": total,
                        "totalPages": total_pages,
                        "hasMore": has_more,
                    },
                }
            ),
            200,
        )

    except Exception as e:
        print(f"💥 Error in get_comments: {str(e)}", flush=True)
        import traceback

        traceback.print_exc()
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500


# POST a new comment
@app.route("/tasks/<task_id>/comments", methods=["POST"])  # pragma: no cover
def add_comment(task_id):  # pragma: no cover
    """
    Add a new comment to a task
    Body: { user_id, username, text, mentioned_users }
    """
    try:
        print(f"📝 POST request received for task_id: {task_id}", flush=True)

        data = request.get_json()

        # Validate required fields
        required_fields = ["user_id", "username", "text"]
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

        # Prepare comment document
        comment_doc = {
            "comment_id": generate_comment_id(),
            "task_id": task_id,
            "user_id": data["user_id"],
            "username": data["username"],
            "text": data["text"].strip(),
            "mentioned_users": data.get("mentioned_users", []),
            "attachment_urls": data.get("attachment_urls", []),
            "created_at": datetime.utcnow().isoformat() + "Z",
        }

        # Insert comment
        comments.insert_one(comment_doc)

        # Remove MongoDB _id for response
        comment_doc.pop("_id", None)

        print(f"✅ Comment created: {comment_doc['comment_id']}", flush=True)

        # Emit Socket.IO event for real-time updates
        socketio.emit("comment_added", {"task_id": task_id, "comment": comment_doc})
        print("📡 Socket.IO event emitted: comment_added", flush=True)

        return (
            jsonify(
                {
                    "message": "Comment successfully created",
                    "comment_id": comment_doc["comment_id"],
                    "comment": comment_doc,
                }
            ),
            201,
        )

    except Exception as e:
        print(f"💥 Error in add_comment: {str(e)}", flush=True)
        import traceback

        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


# DELETE a comment
@app.route("/comments/<comment_id>", methods=["DELETE"])  # pragma: no cover
def delete_comment(comment_id):  # pragma: no cover
    """
    Delete a comment (hard delete)
    Query param: user_id (for permission check - frontend validates this)
    """
    try:
        print(f"🗑️ DELETE request received for comment_id: {comment_id}", flush=True)

        if not comment_id:  # pragma: no cover
            return (
                jsonify({"error": "Missing comment_id parameter"}),
                400,
            )  # pragma: no cover

        # Get user_id from query params (for logging/tracking)
        user_id = request.args.get("user_id")

        # Find the comment first to get task_id for Socket.IO event
        comment = comments.find_one(
            {"comment_id": comment_id}, {"_id": 0, "task_id": 1}
        )

        if not comment:
            print(f"❌ Comment not found: {comment_id}", flush=True)
            return jsonify({"error": "Comment not found"}), 404

        task_id = comment["task_id"]

        # Hard delete
        result = comments.delete_one({"comment_id": comment_id})

        if result.deleted_count == 0:
            return jsonify({"error": "Failed to delete comment"}), 500

        print(f"✅ Comment deleted: {comment_id} by user: {user_id}", flush=True)

        # Emit Socket.IO event for real-time updates
        socketio.emit("comment_deleted", {"task_id": task_id, "comment_id": comment_id})
        print("📡 Socket.IO event emitted: comment_deleted", flush=True)

        return (
            jsonify(
                {
                    "message": f"Comment {comment_id} deleted successfully",
                    "comment_id": comment_id,
                }
            ),
            200,
        )

    except Exception as e:
        print(f"💥 Error in delete_comment: {str(e)}", flush=True)
        import traceback

        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":  # pragma: no cover
    # For development only
    print("🔧 Running in development mode", flush=True)
    socketio.run(app, host="0.0.0.0", port=5703, debug=True, allow_unsafe_werkzeug=True)
else:  # pragma: no cover
    # For production with Gunicorn
    print("🚀 Running in production mode with Gunicorn", flush=True)
    print("✨ Comments service is ready!", flush=True)
