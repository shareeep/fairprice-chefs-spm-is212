import unittest
import types
import importlib
from unittest.mock import MagicMock, patch, Mock
from datetime import datetime, timedelta, date
import pytz


# -------- Fake Flask-Mail -----------------------------------------
class FakeMessage:
    def __init__(self, subject=None, recipients=None, html=None):
        self.subject = subject
        self.recipients = recipients
        self.html = html


class FakeMail:
    def __init__(self, app=None):
        self.sent_messages = []

    def send(self, message):
        self.sent_messages.append(message)


# -------- Fake APScheduler ----------------------------------------
class FakeJob:
    def __init__(self, name, func, next_run_time=None):
        self.name = name
        self.func = func
        self.next_run_time = next_run_time or datetime.now(pytz.UTC)


class FakeScheduler:
    def __init__(self, timezone=None):
        self.jobs = {}
        self.timezone = timezone
        self.started = False

    def add_job(self, func, trigger, id, name, replace_existing=True):
        self.jobs[id] = FakeJob(name, func)

    def get_job(self, job_id):
        return self.jobs.get(job_id)

    def start(self):
        self.started = True


# -------- Test Utilities ------------------------------------------
def load_app_with_fakes():
    import sys

    # Stub flask_mail
    sys.modules["flask_mail"] = types.ModuleType("flask_mail")
    sys.modules["flask_mail"].Mail = FakeMail
    sys.modules["flask_mail"].Message = FakeMessage

    # Stub apscheduler
    sys.modules["apscheduler"] = types.ModuleType("apscheduler")
    sys.modules["apscheduler.schedulers"] = types.ModuleType("apscheduler.schedulers")
    sys.modules["apscheduler.schedulers.background"] = types.ModuleType(
        "apscheduler.schedulers.background"
    )
    sys.modules["apscheduler.triggers"] = types.ModuleType("apscheduler.triggers")
    sys.modules["apscheduler.triggers.cron"] = types.ModuleType(
        "apscheduler.triggers.cron"
    )

    sys.modules["apscheduler.schedulers.background"].BackgroundScheduler = FakeScheduler
    sys.modules["apscheduler.triggers.cron"].CronTrigger = MagicMock()

    # Import and reload the module
    import daily_digest_service

    importlib.reload(daily_digest_service)

    return daily_digest_service, daily_digest_service.app.test_client()


# -------- Test Cases ----------------------------------------------
class TestDailyDigestService(unittest.TestCase):
    def setUp(self):
        self.service, self.client = load_app_with_fakes()

        # Sample test data
        self.test_tasks = [
            {
                "title": "Overdue Task",
                "due_date": (datetime.now().date() - timedelta(days=2)).strftime(
                    "%d-%m-%Y"
                ),
                "priority": "High",
                "status": "In Progress",
            },
            {
                "title": "Due Today Task",
                "due_date": datetime.now().date().strftime("%d-%m-%Y"),
                "priority": "Medium",
                "status": "To Do",
            },
            {
                "title": "Due Tomorrow Task",
                "due_date": (datetime.now().date() + timedelta(days=1)).strftime(
                    "%d-%m-%Y"
                ),
                "priority": "Low",
                "status": "To Do",
            },
            {
                "title": "Due This Week Task",
                "due_date": (datetime.now().date() + timedelta(days=5)).strftime(
                    "%d-%m-%Y"
                ),
                "priority": "Medium",
                "status": "To Do",
            },
            {
                "title": "No Due Date Task",
                "due_date": "",
                "priority": "Low",
                "status": "To Do",
            },
        ]

    # --- Health Check ----------------------------------------------
    def test_health_check(self):
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["status"], "healthy")
        self.assertEqual(data["service"], "daily-digest-service")

    # --- Scheduler Status ------------------------------------------
    def test_scheduler_status(self):
        r = self.client.get("/scheduler-status")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["status"], "active")
        self.assertIn("next_run_time", data)
        self.assertIn("timezone", data)
        self.assertIn("current_time", data)

    def test_scheduler_status_job_not_found(self):
        # Remove the job
        original_get_job = self.service.scheduler.get_job

        def failing_get_job(job_id):
            return None

        self.service.scheduler.get_job = failing_get_job

        r = self.client.get("/scheduler-status")
        self.assertEqual(r.status_code, 404)
        data = r.get_json()
        self.assertEqual(data["status"], "not_found")

        # Restore
        self.service.scheduler.get_job = original_get_job

    def test_scheduler_status_exception(self):
        original_get_job = self.service.scheduler.get_job

        def failing_get_job(job_id):
            raise Exception("Scheduler error")

        self.service.scheduler.get_job = failing_get_job

        r = self.client.get("/scheduler-status")
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertEqual(data["status"], "error")

        # Restore
        self.service.scheduler.get_job = original_get_job

    # --- parse_due_date --------------------------------------------
    def test_parse_due_date_valid(self):
        result = self.service.parse_due_date("15-10-2025")
        self.assertIsNotNone(result)
        self.assertEqual(result, date(2025, 10, 15))

    def test_parse_due_date_invalid(self):
        result = self.service.parse_due_date("invalid-date")
        self.assertIsNone(result)

    def test_parse_due_date_empty(self):
        result = self.service.parse_due_date("")
        self.assertIsNone(result)

    def test_parse_due_date_wrong_format(self):
        result = self.service.parse_due_date("2025-10-15")
        self.assertIsNone(result)

    # --- categorize_tasks ------------------------------------------
    def test_categorize_tasks(self):
        overdue, due_today, due_tomorrow, due_this_week = self.service.categorize_tasks(
            self.test_tasks
        )

        self.assertEqual(len(overdue), 1)
        self.assertEqual(overdue[0]["title"], "Overdue Task")

        self.assertEqual(len(due_today), 1)
        self.assertEqual(due_today[0]["title"], "Due Today Task")

        self.assertEqual(len(due_tomorrow), 1)
        self.assertEqual(due_tomorrow[0]["title"], "Due Tomorrow Task")

        self.assertEqual(len(due_this_week), 1)
        self.assertEqual(due_this_week[0]["title"], "Due This Week Task")

    def test_categorize_tasks_empty_list(self):
        overdue, due_today, due_tomorrow, due_this_week = self.service.categorize_tasks(
            []
        )
        self.assertEqual(len(overdue), 0)
        self.assertEqual(len(due_today), 0)
        self.assertEqual(len(due_tomorrow), 0)
        self.assertEqual(len(due_this_week), 0)

    def test_categorize_tasks_no_due_dates(self):
        tasks = [{"title": "No date 1", "due_date": ""}, {"title": "No date 2"}]
        overdue, due_today, due_tomorrow, due_this_week = self.service.categorize_tasks(
            tasks
        )
        self.assertEqual(len(overdue), 0)
        self.assertEqual(len(due_today), 0)
        self.assertEqual(len(due_tomorrow), 0)
        self.assertEqual(len(due_this_week), 0)

    def test_categorize_tasks_multiple_overdue(self):
        tasks = [
            {
                "title": "Overdue 1",
                "due_date": (datetime.now().date() - timedelta(days=1)).strftime(
                    "%d-%m-%Y"
                ),
            },
            {
                "title": "Overdue 2",
                "due_date": (datetime.now().date() - timedelta(days=5)).strftime(
                    "%d-%m-%Y"
                ),
            },
        ]
        overdue, due_today, due_tomorrow, due_this_week = self.service.categorize_tasks(
            tasks
        )
        self.assertEqual(len(overdue), 2)

    def test_categorize_tasks_week_boundary(self):
        tasks = [
            {
                "title": "Day 7",
                "due_date": (datetime.now().date() + timedelta(days=7)).strftime(
                    "%d-%m-%Y"
                ),
            },
            {
                "title": "Day 8",
                "due_date": (datetime.now().date() + timedelta(days=8)).strftime(
                    "%d-%m-%Y"
                ),
            },
        ]
        overdue, due_today, due_tomorrow, due_this_week = self.service.categorize_tasks(
            tasks
        )
        self.assertEqual(len(due_this_week), 1)
        self.assertEqual(due_this_week[0]["title"], "Day 7")

    # --- generate_task_html ----------------------------------------
    def test_generate_task_html_empty_tasks(self):
        html = self.service.generate_task_html([], "Test Category")
        self.assertIn("Test Category", html)
        self.assertIn("No tasks", html)

    def test_generate_task_html_with_tasks(self):
        tasks = [
            {
                "title": "Test Task",
                "due_date": "15-10-2025",
                "priority": "High",
                "status": "In Progress",
            }
        ]
        html = self.service.generate_task_html(tasks, "Test Category")
        self.assertIn("Test Category", html)
        self.assertIn("1 tasks", html)
        self.assertIn("Test Task", html)
        self.assertIn("15-10-2025", html)
        self.assertIn("High", html)
        self.assertIn("In Progress", html)

    def test_generate_task_html_multiple_tasks(self):
        tasks = [
            {"title": "Task 1", "due_date": "15-10-2025", "priority": "High"},
            {"title": "Task 2", "due_date": "16-10-2025", "priority": "Low"},
        ]
        html = self.service.generate_task_html(tasks, "Multiple Tasks")
        self.assertIn("2 tasks", html)
        self.assertIn("Task 1", html)
        self.assertIn("Task 2", html)

    def test_generate_task_html_missing_fields(self):
        tasks = [{"title": "Minimal Task"}]
        html = self.service.generate_task_html(tasks, "Minimal")
        self.assertIn("Minimal Task", html)
        self.assertIn("No date", html)
        self.assertIn("Unknown", html)

    def test_generate_task_html_untitled_task(self):
        tasks = [{"due_date": "15-10-2025"}]
        html = self.service.generate_task_html(tasks, "Untitled")
        self.assertIn("Untitled", html)

    # --- send_digest_email -----------------------------------------
    @patch("daily_digest_service.mail")
    def test_send_digest_email_success(self, mock_mail):
        result = self.service.send_digest_email(
            email="test@example.com",
            username="Test User",
            overdue=[],
            due_today=[],
            due_tomorrow=[],
            due_this_week=[],
        )
        self.assertTrue(result)

    @patch("daily_digest_service.mail")
    def test_send_digest_email_with_tasks(self, mock_mail):
        overdue, due_today, due_tomorrow, due_this_week = self.service.categorize_tasks(
            self.test_tasks
        )
        result = self.service.send_digest_email(
            email="test@example.com",
            username="Test User",
            overdue=overdue,
            due_today=due_today,
            due_tomorrow=due_tomorrow,
            due_this_week=due_this_week,
        )
        self.assertTrue(result)

    @patch("daily_digest_service.mail")
    def test_send_digest_email_failure(self, mock_mail):
        mock_mail.send.side_effect = Exception("SMTP Error")
        result = self.service.send_digest_email(
            email="test@example.com",
            username="Test User",
            overdue=[],
            due_today=[],
            due_tomorrow=[],
            due_this_week=[],
        )
        self.assertFalse(result)

    # --- test_daily_digest endpoint --------------------------------
    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.send_digest_email")
    def test_test_daily_digest_success(self, mock_send_email, mock_requests_get):
        mock_send_email.return_value = True

        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = self.test_tasks
        mock_requests_get.return_value = mock_response

        r = self.client.get("/test-digest")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["status"], "success")
        self.assertIn("task_counts", data)
        self.assertIn("user_id", data)

    @patch("daily_digest_service.send_digest_email")
    @patch("daily_digest_service.requests.post")
    def test_test_daily_digest_tasks_fetch_failure(self, mock_requests_post, mock_send_email):
        # Simulate tasks API returning an error and email send failing
        mock_response = Mock()
        mock_response.status_code = 500
        mock_requests_post.return_value = mock_response

        mock_send_email.return_value = False

        r = self.client.get("/test-digest")
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertIn("error", data)

    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.send_digest_email")
    def test_test_daily_digest_email_send_failure(
        self, mock_send_email, mock_requests_get
    ):
        mock_send_email.return_value = False

        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = []
        mock_requests_get.return_value = mock_response

        r = self.client.get("/test-digest")
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertIn("error", data)

    @patch("daily_digest_service.send_digest_email")
    @patch("daily_digest_service.requests.post")
    def test_test_daily_digest_exception(self, mock_requests_post, mock_send_email):
        # When tasks POST raises an exception, and email send fails, the route should return 500
        mock_requests_post.side_effect = Exception("Network error")
        mock_send_email.return_value = False

        r = self.client.get("/test-digest")
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertIn("error", data)

    # --- send_daily_digest endpoint --------------------------------
    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.send_digest_email")
    def test_send_daily_digest_success(self, mock_send_email, mock_requests_get):
        mock_send_email.return_value = True

        # Mock users response
        users_response = Mock()
        users_response.status_code = 200
        users_response.json.return_value = [
            {"user_id": "USER-001", "email": "user1@example.com", "username": "User1"},
            {"user_id": "USER-002", "email": "user2@example.com", "username": "User2"},
        ]

        # Mock tasks response
        tasks_response = Mock()
        tasks_response.status_code = 200
        tasks_response.json.return_value = []

        mock_requests_get.side_effect = [users_response, tasks_response, tasks_response]

        r = self.client.get("/send-digest")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["status"], "completed")
        self.assertEqual(data["sent"], 2)
        self.assertEqual(data["errors"], 0)
        self.assertEqual(data["total_users"], 2)

    @patch("daily_digest_service.requests.get")
    def test_send_daily_digest_users_fetch_failure(self, mock_requests_get):
        mock_response = Mock()
        mock_response.status_code = 500
        mock_requests_get.return_value = mock_response

        r = self.client.get("/send-digest")
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertIn("error", data)

    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.send_digest_email")
    def test_send_daily_digest_missing_user_id(
        self, mock_send_email, mock_requests_get
    ):
        users_response = Mock()
        users_response.status_code = 200
        users_response.json.return_value = [
            {"email": "user1@example.com", "username": "User1"},  # Missing user_id
        ]

        mock_requests_get.return_value = users_response

        r = self.client.get("/send-digest")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["sent"], 0)

    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.send_digest_email")
    def test_send_daily_digest_missing_email(self, mock_send_email, mock_requests_get):
        users_response = Mock()
        users_response.status_code = 200
        users_response.json.return_value = [
            {"user_id": "USER-001", "username": "User1"},  # Missing email
        ]

        mock_requests_get.return_value = users_response

        r = self.client.get("/send-digest")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["sent"], 0)

    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.requests.post")
    @patch("daily_digest_service.send_digest_email")
    def test_send_daily_digest_tasks_fetch_error(
        self, mock_send_email, mock_requests_post, mock_requests_get
    ):
        # When tasks POST fails, ensure send_digest_email behavior controls sent/errors
        users_response = Mock()
        users_response.status_code = 200
        users_response.json.return_value = [
            {"user_id": "USER-001", "email": "user1@example.com", "username": "User1"},
        ]

        tasks_response = Mock()
        tasks_response.status_code = 500

        mock_requests_get.return_value = users_response
        mock_requests_post.return_value = tasks_response

        # If send_digest_email fails, errors should increment
        mock_send_email.return_value = False

        r = self.client.get("/send-digest")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["sent"], 0)
        self.assertEqual(data["errors"], 1)

    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.send_digest_email")
    def test_send_daily_digest_email_send_error(
        self, mock_send_email, mock_requests_get
    ):
        mock_send_email.return_value = False

        users_response = Mock()
        users_response.status_code = 200
        users_response.json.return_value = [
            {"user_id": "USER-001", "email": "user1@example.com", "username": "User1"},
        ]

        tasks_response = Mock()
        tasks_response.status_code = 200
        tasks_response.json.return_value = []

        mock_requests_get.side_effect = [users_response, tasks_response]

        r = self.client.get("/send-digest")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["sent"], 0)
        self.assertEqual(data["errors"], 1)

    @patch("daily_digest_service.requests.get")
    def test_send_daily_digest_exception(self, mock_requests_get):
        mock_requests_get.side_effect = Exception("Network error")

        r = self.client.get("/send-digest")
        self.assertEqual(r.status_code, 500)
        data = r.get_json()
        self.assertIn("error", data)

    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.send_digest_email")
    def test_send_daily_digest_user_id_field_variants(
        self, mock_send_email, mock_requests_get
    ):
        """Test handling of both user_id and id fields"""
        mock_send_email.return_value = True

        users_response = Mock()
        users_response.status_code = 200
        users_response.json.return_value = [
            {"user_id": "USER-001", "email": "user1@example.com", "username": "User1"},
            {"id": "USER-002", "email": "user2@example.com", "username": "User2"},
        ]

        tasks_response = Mock()
        tasks_response.status_code = 200
        tasks_response.json.return_value = []

        mock_requests_get.side_effect = [users_response, tasks_response, tasks_response]

        r = self.client.get("/send-digest")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data["sent"], 2)

    # --- send_daily_digest_job -------------------------------------
    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.send_digest_email")
    def test_send_daily_digest_job_success(self, mock_send_email, mock_requests_get):
        mock_send_email.return_value = True

        users_response = Mock()
        users_response.status_code = 200
        users_response.json.return_value = [
            {"user_id": "USER-001", "email": "user1@example.com", "username": "User1"},
        ]

        tasks_response = Mock()
        tasks_response.status_code = 200
        tasks_response.json.return_value = []

        mock_requests_get.side_effect = [users_response, tasks_response]

        # Should not raise exception
        self.service.send_daily_digest_job()
        mock_send_email.assert_called_once()

    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.send_digest_email")
    def test_send_daily_digest_job_skips_user_without_contact(self, mock_send_email, mock_requests_get):
        users_response = Mock()
        users_response.status_code = 200
        users_response.json.return_value = [
            {"user_id": "", "email": "user1@example.com", "username": "User1"},
            {"user_id": "USER-002", "email": None, "username": "User2"},
        ]

        mock_requests_get.side_effect = [users_response]

        self.service.send_daily_digest_job()

        self.assertEqual(mock_requests_get.call_count, 1)
        mock_send_email.assert_not_called()

    @patch("daily_digest_service.requests.get")
    def test_send_daily_digest_job_users_fetch_failure(self, mock_requests_get):
        mock_response = Mock()
        mock_response.status_code = 500
        mock_requests_get.return_value = mock_response

        # Should not raise exception
        self.service.send_daily_digest_job()

    @patch("daily_digest_service.requests.get")
    def test_send_daily_digest_job_exception(self, mock_requests_get):
        mock_requests_get.side_effect = Exception("Network error")

        # Should not raise exception
        self.service.send_daily_digest_job()

    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.requests.post")
    @patch("daily_digest_service.send_digest_email")
    def test_send_daily_digest_job_task_fetch_error_increments_error(self, mock_send_email, mock_requests_post, mock_requests_get):
        users_response = Mock()
        users_response.status_code = 200
        users_response.json.return_value = [
            {"user_id": "USER-001", "email": "user1@example.com", "username": "User1"},
        ]

        tasks_response = Mock()
        tasks_response.status_code = 500

        mock_requests_get.return_value = users_response
        mock_requests_post.return_value = tasks_response

        # Simulate send failing so error_count increments
        mock_send_email.return_value = False

        self.service.send_daily_digest_job()

        # One GET for users, one POST for tasks
        self.assertEqual(mock_requests_get.call_count, 1)
        mock_requests_post.assert_called_once()
        mock_send_email.assert_called_once()

    @patch("daily_digest_service.requests.get")
    @patch("daily_digest_service.requests.post")
    @patch("daily_digest_service.send_digest_email")
    def test_send_daily_digest_job_counts_send_failures(self, mock_send_email, mock_requests_post, mock_requests_get):
        mock_send_email.return_value = False

        users_response = Mock()
        users_response.status_code = 200
        users_response.json.return_value = [
            {"user_id": "USER-001", "email": "user1@example.com", "username": "User1"},
        ]

        tasks_response = Mock()
        tasks_response.status_code = 200
        tasks_response.json.return_value = []

        mock_requests_get.return_value = users_response
        mock_requests_post.return_value = tasks_response

        self.service.send_daily_digest_job()

        mock_send_email.assert_called_once()
        # One GET for users, one POST for tasks
        self.assertEqual(mock_requests_get.call_count, 1)
        mock_requests_post.assert_called_once()

    # --- Edge Cases ------------------------------------------------
    def test_fake_mail_class(self):
        """Test FakeMail class"""
        mail = FakeMail()
        msg = FakeMessage(subject="Test", recipients=["test@example.com"], html="Test")
        mail.send(msg)
        self.assertEqual(len(mail.sent_messages), 1)
        self.assertEqual(mail.sent_messages[0].subject, "Test")

    def test_fake_message_class(self):
        """Test FakeMessage class"""
        msg = FakeMessage(
            subject="Test", recipients=["test@example.com"], html="<p>Test</p>"
        )
        self.assertEqual(msg.subject, "Test")
        self.assertEqual(msg.recipients, ["test@example.com"])
        self.assertEqual(msg.html, "<p>Test</p>")

    def test_fake_scheduler_class(self):
        """Test FakeScheduler class"""
        scheduler = FakeScheduler(timezone=pytz.UTC)
        self.assertFalse(scheduler.started)

        scheduler.add_job(
            func=lambda: None, trigger=None, id="test_job", name="Test Job"
        )
        self.assertIn("test_job", scheduler.jobs)

        job = scheduler.get_job("test_job")
        self.assertIsNotNone(job)
        self.assertEqual(job.name, "Test Job")

        scheduler.start()
        self.assertTrue(scheduler.started)

    def test_fake_job_class(self):
        """Test FakeJob class"""
        next_run = datetime.now(pytz.UTC)
        job = FakeJob(name="Test Job", func=lambda: None, next_run_time=next_run)
        self.assertEqual(job.name, "Test Job")
        self.assertEqual(job.next_run_time, next_run)


if __name__ == "__main__":
    unittest.main(verbosity=2)
