from flask import Flask, jsonify
from flask_cors import CORS
from pymongo import MongoClient
from pymongo.errors import PyMongoError
from dotenv import load_dotenv
from notificationapi_python_server_sdk import notificationapi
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

# Initialize NotificationAPI
notificationapi.init(
    "fj6pb7oqnl8czpzufj8uvpsksj",
    "638s9jff4ohp5qrwp3c597jiktogimvsnpqzuerv78y8z7li0sy9jf8tl7"
)

##allows for old values of documents to be retrieved prior to change
db.command({ "collMod": "tasks", "changeStreamPreAndPostImages": {"enabled": True} }) 


@app.route("/health")
def health_check():
    """Health check endpoint"""
    return jsonify({
        "status": "healthy",
        "service": "notification-test-service"
    }), 200

def insert_notification_to_db(user_ids, task_id, task_name, task_status, change_type, additional_info=None):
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

async def send_email_notification(email, username, subject, html_content, notification_type="task_update"):
    """
    Helper function to send email via NotificationAPI
    """
    try:
        response = await notificationapi.send({
            "type": notification_type,
            "to": {
                "id": email,
                "email": email
            },
            "email": {
                "subject": subject,
                "html": html_content
            }
        })
        print(f"✅ Email sent to {username} ({email})")
        return True
    except Exception as e:
        print(f"❌ Error sending email to {email}: {str(e)}")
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
                status = full_document.get('status', 'Unknown')  # ADDED THIS LINE
                
                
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

                    # DB Insert
                    insert_notification_to_db(
                        user_ids=user_ids,
                        task_id=task_id,
                        task_name=title,
                        task_status=status,
                        change_type="new_task",
                        additional_info={
                            "owner_username": owner_username,
                            "owner_id": owner_id,
                            "creator_username": creator_username,
                            "creator_id": creator_id,
                            "assigned_usernames": assigned_usernames,
                            "assigned_userid": assigned_users
                        }
                    )
                    print(f"📝 New task notification saved to DB")

                    for user_id, details in user_details.items():
                        email = details.get('email')
                        username = details.get('username')
                        
                        if email:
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
                            
                            # Send via NotificationAPI
                            asyncio.run(send_email_notification(
                                email=email,
                                username=username,
                                subject='New Task Added',
                                html_content=html_content,
                                notification_type="new_task"
                            ))
                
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
                        
                        # DB Insert
                        insert_notification_to_db(
                            user_ids=user_ids,
                            task_id=task_id,
                            task_name=title,
                            task_status=new_status,
                            change_type="status_change",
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
                        print(f"🔄 Status change notification saved to DB")
                        
                        for user_id, details in user_details.items():
                            email = details.get('email')
                            username = details.get('username')
                            
                            if email:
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
                                
                                # Send via NotificationAPI
                                asyncio.run(send_email_notification(
                                    email=email,
                                    username=username,
                                    subject=f'Task {task_id} Status Change',
                                    html_content=html_content,
                                    notification_type="status_change"
                                ))
                    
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
                        
                        # DB Insert
                        insert_notification_to_db(
                            user_ids=user_ids,
                            task_id=task_id,
                            task_name=title,
                            task_status=status,
                            change_type="owner_change",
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
                        print(f"👤 Owner change notification saved to DB")
                        
                        for user_id, details in user_details.items():
                            email = details.get('email')
                            username = details.get('username')
                            
                            if email:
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
                                
                                # Send via NotificationAPI
                                asyncio.run(send_email_notification(
                                    email=email,
                                    username=username,
                                    subject=f'Task {task_id} Owner Change',
                                    html_content=html_content,
                                    notification_type="owner_change"
                                ))
                
                elif operation_type == "delete":
                    print("TASK DELETED")
                    before_change = change.get('fullDocumentBeforeChange')
    
                    if before_change is not None:
                        # Extract data from the deleted document
                        task_id = before_change.get('taskId', '')
                        owner_id = before_change.get('ownerId', '')
                        creator_id = before_change.get('creatorId', '')
                        assigned_users = before_change.get('assigned_users', [])
                        title = before_change.get('title', '')
                        status = before_change.get('status', 'Unknown')
                        
                        print(f"Task ID: {task_id}")
                        print(f"Owner ID: {owner_id}")
                        print(f"Creator ID: {creator_id}")
                        print(f"Assigned Users: {assigned_users}")
                        print(f"Title: {title}")
                        
                        # Compile all user IDs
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
                        
                        # DB Insert
                        insert_notification_to_db(
                            user_ids=user_ids,
                            task_id=task_id,
                            task_name=title,
                            task_status=status,
                            change_type="task_deleted",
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
                        print(f"🗑️ Task deletion notification saved to DB")
                        
                        # Send email to each affected user
                        for user_id, details in user_details.items():
                            email = details.get('email')
                            username = details.get('username')
                            
                            if email:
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
                                
                                asyncio.run(send_email_notification(
                                    email=email,
                                    username=username,
                                    subject=f'Task {task_id} Deleted',
                                    html_content=html_content,
                                    notification_type="task_deleted"
                                ))
                    else:
                        print("⚠️ Unable to retrieve deleted task data - fullDocumentBeforeChange is not available")
                
    except PyMongoError as e:
        print(f"MongoDB Watch error: {str(e)}")
        return False
    
    return True

##EDIT SEPERATE THIS INTO TEST FILE
@app.route("/send_test_email")
def send_test_email():
    """
    Test endpoint for NotificationAPI
    """
    try:
        # Use asyncio.run to handle the async call
        response = asyncio.run(notificationapi.send({
            "type": "migration_test",
            "to": {
                "id": "kusugaming@gmail.com", #REPLACE WITH PRIVATE EMAIL
                "email": "kusugaming@gmail.com"
            },
            "email": {
                "subject": "Test Email from NotificationAPI",
                "html": "<strong>This is a test email sent via NotificationAPI</strong>"
            }
        }))
        
        return jsonify({
            "status": "success",
            "message": "Email sent successfully via NotificationAPI"
        }), 200
        
    except Exception as e:
        print(f"Error sending email: {str(e)}")
        return jsonify({
            "status": "error",
            "message": f"Failed to send email: {str(e)}"
        }), 500


if __name__ == "__main__": 
    # Run the Flask app
    app.run(host="0.0.0.0", port=5952)