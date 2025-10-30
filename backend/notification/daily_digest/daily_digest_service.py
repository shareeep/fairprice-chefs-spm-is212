from flask import Flask, jsonify
from flask_cors import CORS
from flask_mail import Mail, Message
from dotenv import load_dotenv
from datetime import datetime, timedelta
import os
import requests
import pytz
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})
load_dotenv()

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

USERS_SERVICE_URL = os.getenv("USERS_SERVICE_URL", "http://users-service:5710")
TASKS_SERVICE_URL = os.getenv("TASKS_SERVICE_URL", "http://tasks-api:5702")
TIMEZONE = pytz.timezone(os.getenv("TIMEZONE", "Asia/Singapore"))
scheduler = BackgroundScheduler(timezone=TIMEZONE)
try:
    REQUEST_TIMEOUT_SECONDS = float(os.getenv("DAILY_DIGEST_HTTP_TIMEOUT", "6"))
except ValueError:
    REQUEST_TIMEOUT_SECONDS = 6.0


def fetch_tasks_for_users(user_ids):
    """Retrieve relevant tasks for a batch of users via the aggregated API."""
    if not user_ids:
        return {}

    try:
        response = requests.post(
            f"{TASKS_SERVICE_URL}/get_tasks_for_users",
            json={"userIds": user_ids},
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
        if response.status_code != 200:
            print(
                f"⚠️ Failed to fetch tasks for users (status {response.status_code})",
                flush=True,
            )
            return {}

        data = response.json() or {}
        tasks_by_user = data.get("tasksByUser")
        if isinstance(tasks_by_user, dict):
            return {uid: tasks_by_user.get(uid, []) for uid in user_ids}

        print("⚠️ Unexpected tasks payload shape", flush=True)
    except Exception as e:
        print(f"❌ Error fetching tasks for users: {str(e)}", flush=True)

    return {}

def send_daily_digest_job():
    """Scheduled job to send daily digest"""
    print(f"Running scheduled daily digest at {datetime.now(TIMEZONE)}")
    print(f"Timezone: {TIMEZONE}")
    try:
        users_response = requests.get(f"{USERS_SERVICE_URL}/get_users")
        if users_response.status_code != 200:
            print("Failed to fetch users for scheduled digest")
            return
        
        users = users_response.json()
        sent_count = 0
        error_count = 0

        eligible_users = []
        for user in users:
            user_id = user.get('user_id') or user.get('id')
            email = user.get('email')
            username = user.get('username', 'User')

            if not user_id or not email:
                print(f"⚠️ Skipping user {username} - missing ID or email")
                continue

            eligible_users.append({
                "user_id": user_id,
                "email": email,
                "username": username,
            })

        user_ids = [entry["user_id"] for entry in eligible_users]
        tasks_by_user = fetch_tasks_for_users(user_ids)

        for entry in eligible_users:
            user_id = entry["user_id"]
            email = entry["email"]
            username = entry["username"]

            tasks = tasks_by_user.get(user_id, [])
            overdue, due_today, due_tomorrow, due_this_week = categorize_tasks(tasks)
            
            if send_digest_email(email, username, overdue, due_today, due_tomorrow, due_this_week):
                sent_count += 1
            else:
                error_count += 1
        
        print(f"Scheduled digest completed: {sent_count} sent, {error_count} errors, {len(users)} total users")
        
    except Exception as e:
        print(f"❌ Error in scheduled daily digest: {str(e)}")

scheduler.add_job(
    func=send_daily_digest_job,
    trigger=CronTrigger(hour=8, minute=0, timezone=TIMEZONE),
    id='daily_digest',
    name='Daily Task Digest at 8:00 AM',
    replace_existing=True
)

scheduler.start()
print(f"Scheduler started with timezone: {TIMEZONE}")
print(f"Next run time: {scheduler.get_job('daily_digest').next_run_time}")

def parse_due_date(due_date_str):
    try:
        return datetime.strptime(due_date_str, "%d-%m-%Y").date()
    except:
        return None

def categorize_tasks(tasks):
    today = datetime.now().date()
    tomorrow = today + timedelta(days=1)
    week_end = today + timedelta(days=7)
    
    overdue = []
    due_today = []
    due_tomorrow = []
    due_this_week = []
    
    for task in tasks:
        due_date = parse_due_date(task.get('due_date', ''))
        if not due_date:
            continue
            
        if due_date < today:
            overdue.append(task)
        elif due_date == today:
            due_today.append(task)
        elif due_date == tomorrow:
            due_tomorrow.append(task)
        elif due_date <= week_end:
            due_this_week.append(task)
    
    return overdue, due_today, due_tomorrow, due_this_week

def generate_task_html(tasks, category_name):
    if not tasks:
        return f"<h3>{category_name}</h3><p>No tasks</p>"
    
    html = f"<h3>{category_name} ({len(tasks)} tasks)</h3><ul>"
    for task in tasks:
        html += f"""
        <li>
            <strong>{task.get('title', 'Untitled')}</strong><br>
            <small>
                Due: {task.get('due_date', 'No date')} | 
                Priority: {task.get('priority', 'Unknown')} | 
                Status: {task.get('status', 'Unknown')}
            </small>
        </li>
        """
    html += "</ul>"
    return html

def send_digest_email(email, username, overdue, due_today, due_tomorrow, due_this_week):
    """Send daily digest email to user"""
    try:
        html_content = f"""
        <html>
            <body>
                <h2>Daily Task Digest - {datetime.now().strftime('%d %B %Y')}</h2>
                <p>Dear {username},</p>
                <p>Here's your daily task summary:</p>
                
                {generate_task_html(overdue, "🚨 Overdue Tasks")}
                {generate_task_html(due_today, "📅 Due Today")}
                {generate_task_html(due_tomorrow, "⏰ Due Tomorrow")}
                {generate_task_html(due_this_week, "📆 Due This Week")}
                
                <p>Best regards,<br>Fairprice Team</p>
            </body>
        </html>
        """
        
        with app.app_context():
            msg = Message(
                subject=f"Daily Task Digest - {datetime.now().strftime('%d %B %Y')}",
                recipients=[email],
                html=html_content
            )
            mail.send(msg)
        
        print(f"✅ Daily digest sent to {username} ({email})")
        return True
    except Exception as e:
        print(f"❌ Error sending digest to {email}: {str(e)}")
        return False

@app.route("/health")
def health_check():
    return jsonify({"status": "healthy", "service": "daily-digest-service"}), 200

@app.route("/scheduler-status")
def scheduler_status():
    """Check scheduler status and next run time"""
    try:
        job = scheduler.get_job('daily_digest')
        if job:
            return jsonify({
                "status": "active",
                "job_name": job.name,
                "next_run_time": job.next_run_time.isoformat() if job.next_run_time else None,
                "timezone": str(TIMEZONE),
                "current_time": datetime.now(TIMEZONE).isoformat()
            }), 200
        else:
            return jsonify({
                "status": "not_found",
                "message": "Scheduled job not found"
            }), 404
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@app.route("/test-digest")
def test_daily_digest():
    """Test route to send digest to specific user"""
    try:
        test_user_id = "293b4d30-b7a9-4344-a0d0-41c0f04ce243" ##this is user002 on db fyi, tbh test email and username is just for logging purposes, to test u needa change the id to whoever is testing
        test_email = os.getenv("TEST_EMAIL_RECIPIENT")
        test_username = "Daily Digest Test User"
        
        print(f"Testing digest for user {test_user_id}")
        
        tasks_by_user = fetch_tasks_for_users([test_user_id])
        tasks = tasks_by_user.get(test_user_id, [])
        overdue, due_today, due_tomorrow, due_this_week = categorize_tasks(tasks)
        
        if send_digest_email(test_email, test_username, overdue, due_today, due_tomorrow, due_this_week):
            return jsonify({
                "status": "success",
                "message": f"Test digest sent to {test_email}",
                "user_id": test_user_id,
                "task_counts": {
                    "overdue": len(overdue),
                    "due_today": len(due_today),
                    "due_tomorrow": len(due_tomorrow),
                    "due_this_week": len(due_this_week)
                }
            }), 200
        else:
            return jsonify({"error": "Failed to send test digest email"}), 500
        
    except Exception as e:
        print(f"❌ Error in test digest: {str(e)}")
        return jsonify({"error": str(e)}), 500

@app.route("/send-digest")
def send_daily_digest():
    """Send daily digest to all users"""
    try:
        # Get all users
        users_response = requests.get(f"{USERS_SERVICE_URL}/get_users")
        if users_response.status_code != 200:
            return jsonify({"error": "Failed to fetch users"}), 500
        
        users = users_response.json()
        sent_count = 0
        error_count = 0

        eligible_users = []
        for user in users:
            user_id = user.get('user_id') or user.get('id')
            email = user.get('email')
            username = user.get('username', 'User')

            if not user_id or not email:
                print(f"⚠️ Skipping user {username} - missing ID or email")
                continue

            eligible_users.append({
                "user_id": user_id,
                "email": email,
                "username": username,
            })

        user_ids = [entry["user_id"] for entry in eligible_users]
        tasks_by_user = fetch_tasks_for_users(user_ids)

        for entry in eligible_users:
            user_id = entry["user_id"]
            email = entry["email"]
            username = entry["username"]

            tasks = tasks_by_user.get(user_id, [])
            overdue, due_today, due_tomorrow, due_this_week = categorize_tasks(tasks)
            
            if send_digest_email(email, username, overdue, due_today, due_tomorrow, due_this_week):
                sent_count += 1
            else:
                error_count += 1
        
        return jsonify({
            "status": "completed",
            "sent": sent_count,
            "errors": error_count,
            "total_users": len(users)
        }), 200
        
    except Exception as e:
        print(f"❌ Error in daily digest: {str(e)}")
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    print("=" * 60)
    print("Starting Daily Digest Service")
    print(f"Daily digest scheduled for 8am ({TIMEZONE})")
    print(f"Next scheduled run: {scheduler.get_job('daily_digest').next_run_time}")
    print("=" * 60)
    app.run(host="0.0.0.0", port=5957, debug=False, use_reloader=False)
