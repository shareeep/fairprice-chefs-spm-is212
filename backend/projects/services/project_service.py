from datetime import datetime
from typing import Optional

from pymongo.errors import DuplicateKeyError
from pydantic import ValidationError  # tolerate legacy/partial docs

from config import get_settings
from models.project import (
    Project,
    ProjectCreate,
    ProjectUpdate,
    generate_project_id,
)
from utils.db import get_db


class ProjectService:
    """
    Service layer for Project operations.
    Note: Instantiate inside a Flask request/app context so get_db() can resolve.
    """

    def __init__(self):
        db = get_db()
        self.collection = db["projects"]
        self.tasks_collection = db["tasks"]
        self.settings = get_settings()

    def create_project(self, project_data: ProjectCreate, owner_id: str, owner_name: str) -> Project:
        """
        Create a project with only name (required) and description (optional).
        Members are not accepted at creation time. Status defaults to 'active'.
        """
        project_id = generate_project_id()
        now = datetime.utcnow()

        project_doc = {
            "project_id": project_id,
            "name": project_data.name,
            "description": project_data.description or "",
            "status": "active",
            "owner_id": owner_id,
            "owner_name": owner_name,
            "members": [],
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

    def get_or_create_personal_project(self, owner_id: str, owner_name: Optional[str] = None) -> Project:
        """
        Get the personal project for a user, or create it if it doesn't exist.
    
        Rules:
        - project_id format: OWN-XXXXXX
        - type: 'personal'
        - no members list; only owner and HR can access
        """
        # Return existing if found (by owner and type)
        doc = self.collection.find_one({"owner_id": owner_id, "type": "personal"})
        if doc:
            try:
                return Project(**doc)
            except ValidationError:
                # Malformed legacy doc; fall through to recreate
                pass
    
        now = datetime.utcnow()
        project_id = generate_project_id(is_personal=True)
        project_doc = {
            "project_id": project_id,
            "name": "Personal Tasks",
            "description": "",
            "status": "active",
            "owner_id": owner_id,
            "owner_name": owner_name or f"User {owner_id}",
            "type": "personal",
            "members": [],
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
            # Race: created concurrently; fetch and return by owner/type
            existing = self.collection.find_one({"owner_id": owner_id, "type": "personal"})
            if not existing:
                raise
            return Project(**existing)

    def get_projects(
        self,
        user_id: str,
        user_role: str,
        status: Optional[str] = None,
        include_deleted: bool = False,
        page: int = 1,
        limit: int = 20,
    ) -> dict:
        query: dict = {}

        if not include_deleted:
            query["deleted"] = False

        if status:
            query["status"] = status

        if user_role == self.settings.role_hr:
            pass
        elif user_role == self.settings.role_manager:
            # Managers should see projects they own, ones they are members of, and their personal project
            query["$or"] = [
                {"owner_id": user_id},
                {"members.user_id": user_id},
                {"owner_id": user_id, "type": "personal"},
            ]
        else:
            # Staff should see projects they are members of OR their own personal project
            query["$or"] = [
                {"members.user_id": user_id},
                {"owner_id": user_id, "type": "personal"},
            ]

        total = self.collection.count_documents(query)

        skip = (page - 1) * limit
        cursor = self.collection.find(query).skip(skip).limit(limit)

        projects = []
        for doc in cursor:
            try:
                project = Project(**doc)
            except ValidationError:
                # Skip legacy or malformed documents that don't match the current schema
                continue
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

    def get_project_by_id(self, project_id: str, user_id: str, user_role: str) -> Optional[Project]:
        doc = self.collection.find_one({"project_id": project_id})
        if not doc:
            return None

        # Hide soft-deleted projects from non-HR users.
        # Some tests may set only deletion dates, so treat any deletion markers as soft-deleted.
        is_marked_deleted = bool(
            doc.get("deleted")
            or doc.get("deletion_date") is not None
            or doc.get("permanent_deletion_date") is not None
        )
        if is_marked_deleted and user_role != self.settings.role_hr:
            return None

        try:
            project = Project(**doc)
        except ValidationError:
            # Document exists but is malformed for current schema; treat as not found to avoid 500s
            return None
        if not project.can_access(user_id, user_role):
            return None

        return project

    def update_project(
        self, project_id: str, update_data: ProjectUpdate, user_id: str, user_role: str
    ) -> Optional[Project]:
        project = self.get_project_by_id(project_id, user_id, user_role)
        if not project or not project.can_modify(user_id, user_role):
            return None

        # Build update payload (allow only specific fields)
        payload = update_data.model_dump(exclude_unset=True)
        allowed = {k: v for k, v in payload.items() if k in {"name", "description", "status"}}
 
        update_dict = {"updated_date": datetime.utcnow(), "updated_by": user_id}
        update_dict.update(allowed)
 
        self.collection.update_one({"project_id": project_id}, {"$set": update_dict})

        return self.get_project_by_id(project_id, user_id, user_role)

    def add_member_if_not_exists(
        self,
        project_id: str,
        user_id: str,
        user_name: str,
        role: str,
    ) -> bool:
        """
        Add a member to a project if they don't already exist.
        Intended to be called by the task service upon task assignment.

        Returns:
            True if a new member was added, False if the member already existed.
        Raises:
            ValueError if the project is not found.
        """
        # Find the project first
        project_doc = self.collection.find_one({"project_id": project_id})
        if not project_doc:
            raise ValueError(f"Project {project_id} not found")

        # Disallow adding members to personal projects
        if project_doc.get("type") == "personal":
            raise ValueError("Cannot add members to a personal project")

        # Idempotent check by unique user_id
        current_members = project_doc.get("members", [])
        if any(m.get("user_id") == user_id for m in current_members):
            return False

        # Validate role minimalistically to align with ProjectMember pattern
        if role not in {"staff", "manager"}:
            raise ValueError("role must be 'staff' or 'manager'")

        new_member = {
            "user_id": user_id,
            "user_name": user_name,
            "role": role,
            "added_date": datetime.utcnow(),
        }

        # Push new member and update audit fields
        self.collection.update_one(
            {"project_id": project_id},
            {
                "$push": {"members": new_member},
                "$set": {
                    "updated_date": datetime.utcnow(),
                    # updated_by is set to the user being added; alternatively could be a system user id
                    "updated_by": user_id,
                },
            },
        )

        return True

    def delete_project(self, project_id: str, user_id: str, user_role: str) -> bool:
        project = self.get_project_by_id(project_id, user_id, user_role)
        if not project or not project.can_modify(user_id, user_role):
            return False

        # Personal projects cannot be deleted by non-HR users
        if project.is_personal and user_role != self.settings.role_hr:
            return False

        now = datetime.utcnow()
        deletion_date = now + self.settings.retention_delta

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
            },
        )

        self.tasks_collection.delete_many(
            {
                "$or": [
                    {"project_id": project_id},
                    {"project": project_id},
                ]
            }
        )
        return True

    def restore_project(self, project_id: str, user_id: str, user_role: str) -> Optional[Project]:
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
            },
        )

        if result.modified_count == 0:
            return None

        return self.get_project_by_id(project_id, user_id, user_role)

    def cleanup_expired_projects(self) -> int:
        now = datetime.utcnow()
        query = {"deleted": True, "permanent_deletion_date": {"$lt": now}}
        result = self.collection.delete_many(query)
        return result.deleted_count