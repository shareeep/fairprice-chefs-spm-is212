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

# Configure Flask-Mail (Gmail SMTP)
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
db.command({ "collMod": "tasks", "changeStreamPreAndPostImages": {"enabled": True} }) 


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

def insert_notification_to_db(user_ids, task_id, task_name, task_status, change_type, additional_info=None, project_id=None):
    """
    Insert notification record into notifications collection
    """
    try:
        notification_doc = {
            "notificationId": f"NOTIF-{uuid.uuid4().hex[:8].upper()}",
            "users": user_ids,
            "taskId": task_id,
            "taskName": task_name,
            "taskStatus": task_status,
            "changeType": change_type,
            "additionalInfo": additional_info or {},
            "projectId": project_id or "",
            "isRead": False,
            "createdAt": datetime.utcnow(),
            "updatedAt": datetime.utcnow()
        }
        
        result = notifications.insert_one(notification_doc)
        print(f"✅ Notification saved to DB: {result.inserted_id}")
        return str(result.inserted_id)
    except Exception as e:
        print(f"❌ Error saving notification to DB: {str(e)}")
        return None

def is_email_allowed(project_id: str) -> bool:
    """
    Check notification_settings for the project to determine if task emails are allowed.
    """
    try:
        if not project_id:
            return False
        settings = notification_settings.find_one({"project_id": project_id})
        # Default allow when no settings document is found (will be tightened later after standardizing)
        if not settings:
            return True
        return bool(settings.get("allowEmailTask", False))
    except Exception as e:
        print(f"⚠️ Failed checking email setting for project {project_id}: {str(e)}")
        return False

def watch_tasks():
    try:
        pipeline = [
            {
                "$match": {
                    "operationType": {"$in": ["insert", "update", "delete"]}
                }
            }
        ]
        
        with tasks.watch(
            pipeline, 
            full_document='updateLookup',
            full_document_before_change='whenAvailable' 
        ) as stream:
            print("Tasks Collection Active and Watching")
            
            for change in stream:
                operation_type = change['operationType']
                full_document = change.get('fullDocument', {})             
                task_id = full_document.get('taskId', '')
                owner_id = full_document.get('ownerId', '')
                creator_id = full_document.get('creatorId', '')
                assigned_users = full_document.get('assigned_users', [])
                title = full_document.get('title', '')
                status = full_document.get('status', '')
                project_id=full_document.get('project', '')
                
                # Case 1: New document added
                if operation_type == "insert":
                    print("NEW TASK ADDED")
                    print(f"Task ID: {task_id}")
                    print(f"Owner ID: {owner_id}")
                    print(f"Creator ID: {creator_id}")
                    print(f"Assigned Users: {assigned_users}")
                    print(f"Title: {title}")
                    
                    user_ids = [owner_id, creator_id] + assigned_users
                    user_ids = list(set([uid for uid in user_ids if uid]))                     
                    user_details = {}
                    for user_id in user_ids:
                        try:
                            response = requests.get(f'http://localhost:5710/get_user/{user_id}')
                            if response.status_code == 200:
                                data = response.json()
                                user_details[user_id] = {
                                    'email': data.get('email', ''),
                                    'username': data.get('username', 'Unknown User')
                                }
                        except Exception as e:
                            print(f"Error fetching user {user_id}: {str(e)}")
                    
                    owner_username = user_details.get(owner_id, {}).get('username', 'Unknown')
                    creator_username = user_details.get(creator_id, {}).get('username', 'Unknown')
                    assigned_usernames = [user_details.get(uid, {}).get('username', 'Unknown') for uid in assigned_users]
                    
                    # DB Insert (New Task)
                    insert_notification_to_db(
                        user_ids=user_ids,
                        task_id=task_id,
                        task_name=title,
                        task_status=status,
                        change_type="new_task",
                        project_id=project_id,
                        additional_info={
                            "owner_username": owner_username,
                            "owner_id": owner_id,
                            "creator_username": creator_username,
                            "creator_id": creator_id,
                            "assigned_usernames": assigned_usernames,
                            "assigned_userid": assigned_users
                        }
                    )
                    print(f"New task notification saved to DB")


                    for user_id, details in user_details.items():
                        email = details.get('email')
                        username = details.get('username')
                        
                        if email and is_email_allowed(project_id):
                            html_content = f"""
                            <html>
                                <body>
                                    <p>Dear {username},</p>
                                    <p>There is a new task added:</p>
                                    <ul>
                                        <li><strong>Task ID:</strong> {task_id}</li>
                                        <li><strong>Task Title:</strong> {title}</li>
                                        <li><strong>Main Assignee:</strong> {owner_username}</li>
                                        <li><strong>Task Creator:</strong> {creator_username}</li>
                                        <li><strong>Assigned Users (Collaborators):</strong> {', '.join(assigned_usernames)}</li>
                                    </ul>
                                    <p>Best regards,<br>Fairprice Gang</p>
                                </body>
                            </html>
                            """
                            
                            # Send Mail
                            send_email_notification(
                                email=email,
                                username=username,
                                subject='New Task Added',
                                html_content=html_content,
                                notification_type="new_task"
                            )
                
                elif operation_type == "update":
                    updated_fields = change['updateDescription']['updatedFields']
                    
                    # Case 2: Status change
                    if 'status' in updated_fields:
                        new_status = updated_fields['status']
                        
                        before_change = change.get('fullDocumentBeforeChange')
                        if before_change is not None:
                            old_status = before_change.get('status', 'unknown')
                        else:
                            old_status = 'unknown'
                        
                        print("TASK STATUS CHANGED")
                        print(f"Task ID: {task_id}")
                        print(f"Original Status: {old_status}")
                        print(f"New Status: {new_status}")
                        
                        user_ids = [owner_id, creator_id] + assigned_users
                        user_ids = list(set([uid for uid in user_ids if uid]))
                        
                        user_details = {}
                        for user_id in user_ids:
                            try:
                                response = requests.get(f'http://localhost:5710/get_user/{user_id}')
                                if response.status_code == 200:
                                    data = response.json()
                                    user_details[user_id] = {
                                        'email': data.get('email', ''),
                                        'username': data.get('username', 'Unknown User')
                                    }
                            except Exception as e:
                                print(f"Error fetching user {user_id}: {str(e)}")
                        
                        owner_username = user_details.get(owner_id, {}).get('username', 'Unknown')
                        creator_username = user_details.get(creator_id, {}).get('username', 'Unknown')
                        assigned_usernames = [user_details.get(uid, {}).get('username', 'Unknown') for uid in assigned_users]
                        
                        # DB Insert Change Status
                        insert_notification_to_db(
                            user_ids=user_ids,
                            task_id=task_id,
                            task_name=title,
                            task_status=new_status,
                            change_type="status_change",
                            project_id=project_id,
                            additional_info={
                                "old_status": old_status,
                                "new_status": new_status,
                                "owner_username": owner_username,
                                "owner_id": owner_id,
                                "creator_username": creator_username,
                                "creator_id": creator_id,
                                "assigned_usernames": assigned_usernames,
                                "assigned_userid": assigned_users
                            }
                        )
                        print(f"Status change notification saved to DB")

                        for user_id, details in user_details.items():
                            email = details.get('email')
                            username = details.get('username')
                            
                            if email and is_email_allowed(project_id):
                                html_content = f"""
                                <html>
                                    <body>
                                        <p>Dear {username},</p>
                                        <p>The status of a task has been changed:</p>
                                        <ul>
                                            <li><strong>Task ID:</strong> {task_id}</li>
                                            <li><strong>Task Title:</strong> {title}</li>
                                            <li><strong>Main Assignee:</strong> {owner_username}</li>
                                            <li><strong>Task Creator:</strong> {creator_username}</li>
                                            <li><strong>Assigned Users (Collaborators):</strong> {', '.join(assigned_usernames)}</li>
                                            <li><strong>Previous Status:</strong> {old_status}</li>
                                            <li><strong>New Status:</strong> {new_status}</li>
                                        </ul>
                                        <p>Best regards,<br>Fairprice Gang</p>
                                    </body>
                                </html>
                                """
                                
                                # Send Mail
                                send_email_notification(
                                    email=email,
                                    username=username,
                                    subject=f'Task {task_id} Status Change',
                                    html_content=html_content,
                                    notification_type="status_change"
                                )
                    
                    # Case 3: Owner change
                    if 'ownerId' in updated_fields:
                        new_owner_id = updated_fields['ownerId']
                        
                        before_change = change.get('fullDocumentBeforeChange')
                        if before_change is not None:
                            old_owner_id = before_change.get('ownerId', 'unknown')
                        else:
                            old_owner_id = 'unknown'
                        
                        print("TASK OWNER CHANGED")
                        print(f"Task ID: {task_id}")
                        print(f"Original Owner ID: {old_owner_id}")
                        print(f"New Owner ID: {new_owner_id}")
                        
                        user_ids = [old_owner_id, new_owner_id, creator_id] + assigned_users
                        user_ids = list(set([uid for uid in user_ids if uid and uid != 'unknown']))
                        
                        user_details = {}
                        for user_id in user_ids:
                            try:
                                response = requests.get(f'http://localhost:5710/get_user/{user_id}')
                                if response.status_code == 200:
                                    data = response.json()
                                    user_details[user_id] = {
                                        'email': data.get('email', ''),
                                        'username': data.get('username', 'Unknown User')
                                    }
                            except Exception as e:
                                print(f"Error fetching user {user_id}: {str(e)}")
                        
                        old_owner_username = user_details.get(old_owner_id, {}).get('username', 'Unknown')
                        new_owner_username = user_details.get(new_owner_id, {}).get('username', 'Unknown')
                        creator_username = user_details.get(creator_id, {}).get('username', 'Unknown')
                        assigned_usernames = [user_details.get(uid, {}).get('username', 'Unknown') for uid in assigned_users]
                        
                        # DB Insert Change Main Assignee
                        insert_notification_to_db(
                            user_ids=user_ids,
                            task_id=task_id,
                            task_name=title,
                            task_status=status,
                            change_type="owner_change",
                            project_id=project_id,
                            additional_info={
                                "old_owner_username": old_owner_username,
                                "old_owner_id": old_owner_id,
                                "new_owner_username": new_owner_username,
                                "new_owner_id": new_owner_id,
                                "creator_username": creator_username,
                                "creator_id": creator_id,
                                "assigned_usernames": assigned_usernames,
                                "assigned_userid": assigned_users
                            }
                        )
                        print(f"Owner change notification saved to DB")

                        for user_id, details in user_details.items():
                            email = details.get('email')
                            username = details.get('username')
                            
                            if email and is_email_allowed(project_id):
                                html_content = f"""
                                <html>
                                    <body>
                                        <p>Dear {username},</p>
                                        <p>The owner of a task has been changed:</p>
                                        <ul>
                                            <li><strong>Task ID:</strong> {task_id}</li>
                                            <li><strong>Task Title:</strong> {title}</li>
                                            <li><strong>Previous Main Assignee:</strong> {old_owner_username}</li>
                                            <li><strong>New Main Assignee:</strong> {new_owner_username}</li>
                                            <li><strong>Task Creator:</strong> {creator_username}</li>
                                            <li><strong>Assigned Users (Collaborators):</strong> {', '.join(assigned_usernames)}</li>
                                        </ul>
                                        <p>Best regards,<br>Fairprice Gang</p>
                                    </body>
                                </html>
                                """
                                
                                # Send Mail
                                send_email_notification(
                                    email=email,
                                    username=username,
                                    subject=f'Task {task_id} Owner Change',
                                    html_content=html_content,
                                    notification_type="owner_change"
                                )
                
                elif operation_type == "delete":
                    print("TASK DELETED")
                    before_change = change.get('fullDocumentBeforeChange')
    
                    if before_change is not None:
                        # Extract deletde doc data
                        task_id = before_change.get('taskId', '')
                        owner_id = before_change.get('ownerId', '')
                        creator_id = before_change.get('creatorId', '')
                        assigned_users = before_change.get('assigned_users', [])
                        title = before_change.get('title', '')
                        status = before_change.get('status', 'Unknown')
                        project_id = before_change.get('project', '')
                        
                        print(f"Task ID: {task_id}")
                        print(f"Owner ID: {owner_id}")
                        print(f"Creator ID: {creator_id}")
                        print(f"Assigned Users: {assigned_users}")
                        print(f"Title: {title}")
                        
                        user_ids = [owner_id, creator_id] + assigned_users
                        user_ids = list(set([uid for uid in user_ids if uid]))
                        
                        # Fetch user details
                        user_details = {}
                        for user_id in user_ids:
                            try:
                                response = requests.get(f'http://localhost:5710/get_user/{user_id}')
                                if response.status_code == 200:
                                    data = response.json()
                                    user_details[user_id] = {
                                        'email': data.get('email', ''),
                                        'username': data.get('username', 'Unknown User')
                                    }
                            except Exception as e:
                                print(f"Error fetching user {user_id}: {str(e)}")
                        
                        # Get usernames for display
                        owner_username = user_details.get(owner_id, {}).get('username', 'Unknown')
                        creator_username = user_details.get(creator_id, {}).get('username', 'Unknown')
                        assigned_usernames = [user_details.get(uid, {}).get('username', 'Unknown') for uid in assigned_users]
                        
                        # DB Insert Delete
                        insert_notification_to_db(
                            user_ids=user_ids,
                            task_id=task_id,
                            task_name=title,
                            task_status=status,
                            change_type="task_deleted",
                            project_id=project_id,
                            additional_info={
                                "owner_username": owner_username,
                                "owner_id": owner_id,
                                "creator_username": creator_username,
                                "creator_id": creator_id,
                                "assigned_usernames": assigned_usernames,
                                "assigned_userid": assigned_users,
                                "status_at_deletion": status
                            }
                        )
                        print(f"Task deletion notification saved to DB")

                        # Send email to each affected user
                        for user_id, details in user_details.items():
                            email = details.get('email')
                            username = details.get('username')
                            
                            if email and is_email_allowed(project_id):
                                html_content = f"""
                                <html>
                                    <body>
                                        <p>Dear {username},</p>
                                        <p>A task you were involved in has been deleted:</p>
                                        <ul>
                                            <li><strong>Task ID:</strong> {task_id}</li>
                                            <li><strong>Task Title:</strong> {title}</li>
                                            <li><strong>Status at Deletion:</strong> {status}</li>
                                            <li><strong>Main Assignee:</strong> {owner_username}</li>
                                            <li><strong>Task Creator:</strong> {creator_username}</li>
                                            <li><strong>Assigned Users (Collaborators):</strong> {', '.join(assigned_usernames) if assigned_usernames else 'None'}</li>
                                        </ul>
                                        <p>Best regards,<br>Fairprice Gang</p>
                                    </body>
                                </html>
                                """
                                
                                # Send Mail
                                send_email_notification(
                                    email=email,
                                    username=username,
                                    subject=f'Task {task_id} Deleted',
                                    html_content=html_content,
                                    notification_type="task_deleted"
                                )
                    else:
                        print("Unable to retrieve deleted task data - fullDocumentBeforeChange is not available")
                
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
    watch_tasks()
    app.run(host="0.0.0.0", port=5952, debug=True)