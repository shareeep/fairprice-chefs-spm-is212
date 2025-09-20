from datetime import datetime
from typing import List, Optional

from pymongo.errors import DuplicateKeyError

from config import get_settings
from models.project import (
    Project,
    ProjectCreate,
    ProjectUpdate,
    ProjectMember,
    ProjectMemberUpdate,
    generate_project_id,
)
from utils.db import get_db


class ProjectService:
    def __init__(self):
        self.db = get_db()
        self.collection = self.db["projects"]
        self.tasks_collection = self.db["tasks"]
        self.settings = get_settings()

    def create_project(self, project_data: ProjectCreate, owner_id: int, owner_name: str) -> Project:
        """Create a new project"""
        project_id = generate_project_id()
        now = datetime.utcnow()

        project_doc = {
            "project_id": project_id,
            "name": project_data.name,
            "description": project_data.description,
            "status": project_data.status,
            "owner_id": owner_id,
            "owner_name": owner_name,
            "members": [m.dict() for m in project_data.members],
            "created_date": now,
            "updated_date": now,
            "deleted": False,
            "deletion_date": None,
            "permanent_deletion_date": None,
            "created_by": owner_id,
            "updated_by": owner_id,
        }

        try:
            self.collection.insert_one(project_doc)
            return Project(**project_doc)
        except DuplicateKeyError:
            raise ValueError("Project ID collision, please try again")

    def get_projects(
        self,
        user_id: int,
        user_role: str,
        status: Optional[str] = None,
        include_deleted: bool = False,
        page: int = 1,
        limit: int = 20,
    ) -> dict:
        """Get projects accessible to user with pagination"""
        query = {}

        if not include_deleted:
            query["deleted"] = False

        if status:
            query["status"] = status

        # Build access filter based on role
        if user_role == self.settings.role_hr:
            # HR sees all projects
            pass
        elif user_role == self.settings.role_manager:
            # Managers see their own projects
            query["owner_id"] = user_id
        else:
            # Staff see projects they're members of
            query["members.user_id"] = user_id

        # Get total count
        total = self.collection.count_documents(query)

        # Get paginated results
        skip = (page - 1) * limit
        cursor = self.collection.find(query).skip(skip).limit(limit)

        projects = []
        for doc in cursor:
            project = Project(**doc)
            if project.can_access(user_id, user_role):
                projects.append(project)

        pages = (total + limit - 1) // limit

        return {
            "projects": projects,
            "pagination": {
                "page": page,
                "limit": limit,
                "total": total,
                "pages": pages,
            },
        }

    def get_project_by_id(self, project_id: str, user_id: int, user_role: str) -> Optional[Project]:
        """Get a single project by ID"""
        doc = self.collection.find_one({"project_id": project_id})
        if not doc:
            return None

        project = Project(**doc)
        if not project.can_access(user_id, user_role):
            return None

        return project

    def update_project(
        self, project_id: str, update_data: ProjectUpdate, user_id: int, user_role: str
    ) -> Optional[Project]:
        """Update project details"""
        project = self.get_project_by_id(project_id, user_id, user_role)
        if not project or not project.can_modify(user_id, user_role):
            return None

        update_dict = {"updated_date": datetime.utcnow(), "updated_by": user_id}
        update_dict.update(update_data.dict(exclude_unset=True))

        result = self.collection.update_one(
            {"project_id": project_id}, {"$set": update_dict}
        )

        if result.modified_count == 0:
            return None

        return self.get_project_by_id(project_id, user_id, user_role)

    def update_project_members(
        self, project_id: str, member_update: ProjectMemberUpdate, user_id: int, user_role: str
    ) -> Optional[Project]:
        """Add or remove project members"""
        project = self.get_project_by_id(project_id, user_id, user_role)
        if not project or not project.can_modify(user_id, user_role):
            return None

        if member_update.action == "add":
            # Add new members
            new_members = []
            for member in member_update.members:
                # Check if already a member
                if any(m.user_id == member.user_id for m in project.members):
                    continue
                new_members.append(member.dict())

            if new_members:
                self.collection.update_one(
                    {"project_id": project_id},
                    {"$push": {"members": {"$each": new_members}}}
                )

        elif member_update.action == "remove":
            # Remove members
            user_ids_to_remove = set(member_update.user_ids)
            updated_members = [
                m for m in project.members
                if m.user_id not in user_ids_to_remove
            ]

            self.collection.update_one(
                {"project_id": project_id},
                {"$set": {"members": [m.dict() for m in updated_members]}}
            )

        return self.get_project_by_id(project_id, user_id, user_role)

    def delete_project(self, project_id: str, user_id: int, user_role: str) -> bool:
        """Soft delete a project and its tasks"""
        project = self.get_project_by_id(project_id, user_id, user_role)
        if not project or not project.can_modify(user_id, user_role):
            return False

        now = datetime.utcnow()
        deletion_date = now + self.settings.retention_delta

        # Soft delete project
        self.collection.update_one(
            {"project_id": project_id},
            {
                "$set": {
                    "deleted": True,
                    "deletion_date": now,
                    "permanent_deletion_date": deletion_date,
                    "updated_date": now,
                    "updated_by": user_id,
                }
            }
        )

        # Delete associated tasks
        self.tasks_collection.delete_many({"project_id": project_id})

        return True

    def restore_project(self, project_id: str, user_id: int, user_role: str) -> Optional[Project]:
        """Restore a soft-deleted project (HR only)"""
        if user_role != self.settings.role_hr:
            return None

        result = self.collection.update_one(
            {"project_id": project_id, "deleted": True},
            {
                "$set": {
                    "deleted": False,
                    "deletion_date": None,
                    "permanent_deletion_date": None,
                    "updated_date": datetime.utcnow(),
                    "updated_by": user_id,
                }
            }
        )

        if result.modified_count == 0:
            return None

        return self.get_project_by_id(project_id, user_id, user_role)

    def cleanup_expired_projects(self) -> int:
        """Permanently delete projects past retention period"""
        now = datetime.utcnow()
        query = {
            "deleted": True,
            "permanent_deletion_date": {"$lt": now}
        }

        result = self.collection.delete_many(query)
        return result.deleted_count


# Global service instance
project_service = ProjectService()