import logging
from datetime import datetime

from config import get_settings
from utils.db import get_db

logger = logging.getLogger(__name__)


class CleanupService:
    """
    Service for cleaning up expired soft-deleted projects and associated data.
    Note: Instantiate inside an application context so get_db() resolves.
    """

    def __init__(self):
        db = get_db()
        self.projects_collection = db["projects"]
        self.tasks_collection = db["tasks"]
        self.settings = get_settings()

    def cleanup_expired_projects(self) -> dict:
        """
        Permanently delete projects that have exceeded the retention period.
        Also deletes all associated tasks.
        """
        now = datetime.utcnow()

        expired_projects = list(
            self.projects_collection.find(
                {"deleted": True, "permanent_deletion_date": {"$lt": now}}
            )
        )

        if not expired_projects:
            logger.info("No expired projects found for cleanup")
            return {
                "projects_deleted": 0,
                "tasks_deleted": 0,
                "timestamp": now.isoformat() + "Z",
            }

        project_ids = [p["project_id"] for p in expired_projects]

        tasks_result = self.tasks_collection.delete_many({"project_id": {"$in": project_ids}})
        projects_result = self.projects_collection.delete_many({"project_id": {"$in": project_ids}})

        logger.info(
            f"Cleaned up {projects_result.deleted_count} expired projects "
            f"and {tasks_result.deleted_count} associated tasks"
        )

        return {
            "projects_deleted": projects_result.deleted_count,
            "tasks_deleted": tasks_result.deleted_count,
            "project_ids": project_ids,
            "timestamp": now.isoformat() + "Z",
        }

    def get_cleanup_status(self) -> dict:
        """
        Get statistics about projects pending cleanup.
        """
        now = datetime.utcnow()

        pending_count = self.projects_collection.count_documents(
            {"deleted": True, "permanent_deletion_date": {"$gte": now}}
        )
        ready_count = self.projects_collection.count_documents(
            {"deleted": True, "permanent_deletion_date": {"$lt": now}}
        )

        next_cleanup = self.projects_collection.find_one(
            {"deleted": True, "permanent_deletion_date": {"$gte": now}},
            sort=[("permanent_deletion_date", 1)],
        )

        return {
            "pending_cleanup": pending_count,
            "ready_for_cleanup": ready_count,
            "next_cleanup_date": (
                next_cleanup["permanent_deletion_date"].isoformat() + "Z" if next_cleanup else None
            ),
            "retention_days": self.settings.soft_delete_retention_days,
            "timestamp": now.isoformat() + "Z",
        }

    def force_cleanup_project(self, project_id: str) -> bool:
        """
        Force immediate permanent deletion of a specific project.
        Use with caution - this bypasses the retention period.
        """
        self.tasks_collection.delete_many({"project_id": project_id})
        result = self.projects_collection.delete_one({"project_id": project_id})
        if result.deleted_count > 0:
            logger.warning(f"Force deleted project {project_id}")
            return True
        return False


def scheduled_cleanup():
    """
    Function to be called by a scheduler (e.g., cron job, APScheduler)
    to perform regular cleanup of expired projects.
    """
    try:
        # Instantiate within the call so it runs under a valid app context
        service = CleanupService()
        result = service.cleanup_expired_projects()
        logger.info(f"Scheduled cleanup completed: {result}")
        return result
    except Exception as e:
        logger.error(f"Scheduled cleanup failed: {e}")
        raise