from flask import Flask, jsonify
from flask_cors import CORS
from pymongo import MongoClient
from pymongo.errors import PyMongoError
from dotenv import load_dotenv
from flask_mail import Mail, Message
from datetime import datetime
import os
import requests
import asyncio
import uuid

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})
load_dotenv()
uri = os.getenv("MONGODB_URI")
client = MongoClient(uri)
db = client["fairprice_db"]
tasks = db["tasks"]
comments = db["comments"]
users = db["users"]
notifications = db["notifications"]
notification_settings=db["notification_settings"]
app.config["MAIL_SERVER"] = os.getenv("MAIL_SERVER", "smtp.gmail.com")
app.config["MAIL_PORT"] = int(os.getenv("MAIL_PORT", 587))
app.config["MAIL_USE_TLS"] = os.getenv("MAIL_USE_TLS", "true").lower() == "true"
app.config["MAIL_USE_SSL"] = os.getenv("MAIL_USE_SSL", "false").lower() == "true"
app.config["MAIL_USERNAME"] = os.getenv("MAIL_USERNAME")
app.config["MAIL_PASSWORD"] = os.getenv("MAIL_PASSWORD")

default_sender = os.getenv("MAIL_DEFAULT_SENDER") or os.getenv("MAIL_USERNAME")
if default_sender:
    app.config["MAIL_DEFAULT_SENDER"] = default_sender

mail = Mail(app)

##allows for old values of documents to be retrieved prior to change
db.command({ "collMod": "comments", "changeStreamPreAndPostImages": {"enabled": True} }) 


@app.route("/health")
def health_check():
    """Health check endpoint"""
    return jsonify({
        "status": "healthy",
        "service": "notification-test-service"
    }), 200


def send_email_notification(email, username, subject, html_content, notification_type="task_update"):
    """
    Helper function to send email via Flask-Mail (SMTP)
    """
    try:
        with app.app_context():
            msg = Message(subject=subject, recipients=[email], html=html_content)
            mail.send(msg)
        print(f"✅ Email sent to {username} ({email})")
        return True
    except Exception as e:
        print(f"❌ Error sending email to {email}: {str(e)}")
        return False

def insert_comment_notification(task_id: str, change_type: str, comment_id: str, commenter_id: str, mentioned_users_arr, users_involved_arr, created_at_iso: str, comment_text: str):
    """
    Insert notification record for comments and mentions with the required schema.
    """
    try:
        notification_doc = {
            "notificationId": f"NOTIF-{uuid.uuid4().hex[:8].upper()}",
            "taskId": task_id,
            "changeType": change_type, 
            "comment_id": comment_id,
            "commenter_id": commenter_id,
            "mentioned_users": mentioned_users_arr or [],
            "users_involved": users_involved_arr or [],
            "created_at": created_at_iso or datetime.utcnow().isoformat(),
            "text": comment_text or "",
            "isRead": False
        }
        result = notifications.insert_one(notification_doc)
        print(f"✅ Comment notification saved to DB: {result.inserted_id}")
        return str(result.inserted_id)
    except Exception as e:
        print(f"❌ Error saving comment notification to DB: {str(e)}")
        return None

def is_email_allowed(project_id: str) -> bool:
    """
    Check notification_settings for the project to determine if task emails are allowed.
    """
    try:
        if not project_id:
            return False
        settings = notification_settings.find_one({"project_id": project_id})
        # for now if dh in notif settings ill j return true, by right every proj shld have a notif settings document
        if not settings:
            return True
        return bool(settings.get("allowEmailComments", False))
    except Exception as e:
        print(f"Failed checking email setting for project {project_id}: {str(e)}")
        return False

def watch_comments():
    try:
        pipeline = [
            {
                "$match": {
                    "operationType": {"$in": ["insert"]}
                }
            }
        ]
        with comments.watch(pipeline, full_document='updateLookup') as stream:
            print("Comments Collection Active and Watching (insert only)")
            for change in stream:
                full_document = change.get('fullDocument', {})
                if not full_document:
                    continue

                comment_id = full_document.get('comment_id', '')
                task_id = full_document.get('task_id', '')
                commenter_id = full_document.get('user_id', '')
                commenter_username = full_document.get('username', 'Unknown User')
                text = full_document.get('text', '')
                mentioned_users_arr = full_document.get('mentioned_users', []) or []
                created_at_iso = full_document.get('created_at', datetime.utcnow().isoformat())

                # Fetch task participants
                task_doc = tasks.find_one({"taskId": task_id}) or tasks.find_one({"task_id": task_id})
                if not task_doc:
                    print(f"⚠️ Task not found for task_id={task_id}; skipping email/notification for comment {comment_id}")
                    continue

                owner_id = task_doc.get('ownerId', '')
                creator_id = task_doc.get('creatorId', '')
                assigned_users = task_doc.get('assigned_users', []) or []
                project_id = task_doc.get('project', '')

                users_involved = list(set(list({uid for uid in ([owner_id, creator_id] + assigned_users) if uid})))
                mentioned_user_ids = [u.get('user_id') for u in mentioned_users_arr if isinstance(u, dict) and u.get('user_id')]
                detail_lookup_ids = list({*users_involved, *mentioned_user_ids, commenter_id})

                user_details = {}
                for uid in detail_lookup_ids:
                    try:
                        response = requests.get(f'http://localhost:5710/get_user/{uid}')
                        if response.status_code == 200:
                            data = response.json()
                            user_details[uid] = {
                                'email': data.get('email', ''),
                                'username': data.get('username', 'Unknown User')
                            }
                    except Exception as e:
                        print(f"Error fetching user {uid}: {str(e)}")

                # Email 1: New comment to all task participants
                for uid in users_involved:
                    details = user_details.get(uid, {})
                    email = details.get('email')
                    username = details.get('username') or 'User'
                    if email and is_email_allowed(project_id):
                        html_content = f"""
                        <html>
                            <body>
                                <p>Dear {username},</p>
                                <p>A new comment was added to Task {task_id} by {commenter_username}:</p>
                                <blockquote style="white-space:pre-wrap;">{text}</blockquote>
                                <p>Best regards,<br>Fairprice Gang</p>
                            </body>
                        </html>
                        """
                        send_email_notification(
                            email=email,
                            username=username,
                            subject=f'New Comment on Task {task_id}',
                            html_content=html_content,
                            notification_type="new_comment"
                        )

                insert_comment_notification(
                    task_id=task_id,
                    change_type="new_comment",
                    comment_id=comment_id,
                    commenter_id=commenter_id,
                    mentioned_users_arr=mentioned_users_arr,
                    users_involved_arr=users_involved,
                    created_at_iso=created_at_iso,
                    comment_text=text
                )

                # Email 2: Mentions only to mentioned users
                for mentioned_id in mentioned_user_ids:
                    details = user_details.get(mentioned_id, {})
                    email = details.get('email')
                    username = details.get('username') or 'User'
                    if email and is_email_allowed(project_id):
                        html_content = f"""
                        <html>
                            <body>
                                <p>Dear {username},</p>
                                <p>You were mentioned in a comment on Task {task_id} by {commenter_username}:</p>
                                <blockquote style="white-space:pre-wrap;">{text}</blockquote>
                                <p>Best regards,<br>Fairprice Gang</p>
                            </body>
                        </html>
                        """
                        send_email_notification(
                            email=email,
                            username=username,
                            subject=f'You were mentioned on Task {task_id}',
                            html_content=html_content,
                            notification_type="mention"
                        )

                if mentioned_user_ids:
                    insert_comment_notification(
                        task_id=task_id,
                        change_type="mention",
                        comment_id=comment_id,
                        commenter_id=commenter_id,
                        mentioned_users_arr=mentioned_users_arr,
                        users_involved_arr=users_involved,
                        created_at_iso=created_at_iso,
                        comment_text=text
                    )

    except PyMongoError as e:
        print(f"MongoDB Watch error: {str(e)}")
        return False
    return True


@app.route("/send_test_email")
def send_test_email():
    """
    Test endpoint for Flask-Mail
    """
    try:
        test_recipient = os.getenv("TEST_EMAIL_RECIPIENT") or os.getenv("MAIL_USERNAME")
        html_content = """
        <strong>This is a test email sent via Flask-Mail (Gmail SMTP)</strong>
        """
        send_email_notification(
            email=test_recipient,
            username="Test User",
            subject="Test Email from Flask-Mail",
            html_content=html_content,
            notification_type="migration_test"
        )
        return jsonify({
            "status": "success",
            "message": "Email sent successfully via Flask-Mail"
        }), 200
    except Exception as e:
        print(f"Error sending email: {str(e)}")
        return jsonify({
            "status": "error",
            "message": f"Failed to send email: {str(e)}"
        }), 500


if __name__ == "__main__":
    watch_comments()
    app.run(host="0.0.0.0", port=5969, debug=True)