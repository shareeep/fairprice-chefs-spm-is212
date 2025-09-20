import logging
from datetime import datetime, timedelta

from config import get_settings
from utils.db import get_db

logger = logging.getLogger(__name__)


class CleanupService:
    """
    Service for cleaning up expired soft-deleted projects and associated data.
    """

    def __init__(self):
        self.db = get_db()
        self.projects_collection = self.db["projects"]
        self.tasks_collection = self.db["tasks"]
        self.settings = get_settings()

    def cleanup_expired_projects(self) -> dict:
        """
        Permanently delete projects that have exceeded the retention period.
        Also deletes all associated tasks.

        Returns:
            dict: Cleanup statistics
        """
        now = datetime.utcnow()

        # Find expired projects
        expired_projects = list(
            self.projects_collection.find({
                "deleted": True,
                "permanent_deletion_date": {"$lt": now}
            })
        )

        if not expired_projects:
            logger.info("No expired projects found for cleanup")
            return {
                "projects_deleted": 0,
                "tasks_deleted": 0,
                "timestamp": now.isoformat() + "Z"
            }

        project_ids = [p["project_id"] for p in expired_projects]

        # Delete associated tasks
        tasks_result = self.tasks_collection.delete_many({
            "project_id": {"$in": project_ids}
        })

        # Delete expired projects
        projects_result = self.projects_collection.delete_many({
            "project_id": {"$in": project_ids}
        })

        logger.info(
            f"Cleaned up {projects_result.deleted_count} expired projects "
            f"and {tasks_result.deleted_count} associated tasks"
        )

        return {
            "projects_deleted": projects_result.deleted_count,
            "tasks_deleted": tasks_result.deleted_count,
            "project_ids": project_ids,
            "timestamp": now.isoformat() + "Z"
        }

    def get_cleanup_status(self) -> dict:
        """
        Get statistics about projects pending cleanup.
        """
        now = datetime.utcnow()
        retention_period = self.settings.retention_delta

        # Count projects pending deletion
        pending_count = self.projects_collection.count_documents({
            "deleted": True,
            "permanent_deletion_date": {"$gte": now}
        })

        # Count projects ready for deletion
        ready_count = self.projects_collection.count_documents({
            "deleted": True,
            "permanent_deletion_date": {"$lt": now}
        })

        # Get next cleanup date
        next_cleanup = self.projects_collection.find_one(
            {"deleted": True, "permanent_deletion_date": {"$gte": now}},
            sort=[("permanent_deletion_date", 1)]
        )

        return {
            "pending_cleanup": pending_count,
            "ready_for_cleanup": ready_count,
            "next_cleanup_date": (
                next_cleanup["permanent_deletion_date"].isoformat() + "Z"
                if next_cleanup else None
            ),
            "retention_days": self.settings.soft_delete_retention_days,
            "timestamp": now.isoformat() + "Z"
        }

    def force_cleanup_project(self, project_id: str) -> bool:
        """
        Force immediate permanent deletion of a specific project.
        Use with caution - this bypasses the retention period.

        Args:
            project_id: The project ID to delete

        Returns:
            bool: True if project was deleted, False otherwise
        """
        # Delete associated tasks first
        self.tasks_collection.delete_many({"project_id": project_id})

        # Delete the project
        result = self.projects_collection.delete_one({"project_id": project_id})

        if result.deleted_count > 0:
            logger.warning(f"Force deleted project {project_id}")
            return True

        return False


# Global service instance
cleanup_service = CleanupService()


def scheduled_cleanup():
    """
    Function to be called by a scheduler (e.g., cron job, APScheduler)
    to perform regular cleanup of expired projects.
    """
    try:
        result = cleanup_service.cleanup_expired_projects()
        logger.info(f"Scheduled cleanup completed: {result}")
        return result
    except Exception as e:
        logger.error(f"Scheduled cleanup failed: {e}")
        raise