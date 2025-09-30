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
        # Build query robustly, including docs where "deleted" field may be missing
        and_clauses: list[dict] = []

        if not include_deleted:
            and_clauses.append({
                "$or": [
                    {"deleted": False},
                    {"deleted": {"$exists": False}}
                ]
            })

        if status:
            and_clauses.append({"status": status})

        # Role access filters
        if user_role == self.settings.role_hr:
            role_clause = {}  # HR sees everything (subject to deleted filter)
        elif user_role == self.settings.role_manager:
            # Managers: own projects, membership projects, and personal
            # Support both member formats: array of strings ["user_id"] OR array of objects [{"user_id": "..."}]
            role_clause = {
                "$or": [
                    {"owner_id": user_id},
                    {"members.user_id": user_id},  # Object format
                    {"members": user_id},           # String format (legacy)
                    {"owner_id": user_id, "type": "personal"},
                ]
            }
        else:
            # Staff: membership projects and personal
            # Support both member formats: array of strings ["user_id"] OR array of objects [{"user_id": "..."}]
            role_clause = {
                "$or": [
                    {"members.user_id": user_id},  # Object format
                    {"members": user_id},           # String format (legacy)
                    {"owner_id": user_id, "type": "personal"},
                ]
            }

        if role_clause:
            and_clauses.append(role_clause)

        if len(and_clauses) == 0:
            query: dict = {}
        elif len(and_clauses) == 1:
            query = and_clauses[0]
        else:
            query = {"$and": and_clauses}

        total = self.collection.count_documents(query)
 
        skip = (page - 1) * limit
        # Sort deterministically so page 1 always shows the most recent projects
        cursor = (
            self.collection
            .find(query)
            .sort("created_date", -1)  # newest first
            .skip(skip)
            .limit(limit)
        )
 
        projects = []
        for doc in cursor:
            try:
                project = Project(**doc)
            except ValidationError:
                # Attempt to sanitize legacy/seed data (roles casing, missing fields) before skipping
                try:
                    # Normalize members list
                    members = doc.get("members", [])
                    if isinstance(members, list):
                        fixed_members = []
                        for m in members:
                            if isinstance(m, dict):
                                uid = str(m.get("user_id", "") or "")
                                uname = str(m.get("user_name", f"User {uid}") if uid else m.get("user_name", ""))
                                role = str(m.get("role", "staff") or "staff").lower()
                                if role not in {"staff", "manager", "hr", "admin"}:
                                    role = "staff"
                                fixed = {
                                    "user_id": uid,
                                    "user_name": uname,
                                    "role": role,
                                }
                                # Preserve added_date if present
                                if "added_date" in m:
                                    fixed["added_date"] = m["added_date"]
                                fixed_members.append(fixed)
                            elif isinstance(m, str):
                                # Legacy shape: members is array of user_id strings
                                uid = str(m)
                                fixed_members.append({
                                    "user_id": uid,
                                    "user_name": f"User {uid}",
                                    "role": "staff",
                                })
                            else:
                                # Unsupported member shape; skip safely
                                continue
                        doc["members"] = fixed_members

                    # Ensure type and status are strings with sensible defaults
                    t = doc.get("type", "regular") or "regular"
                    doc["type"] = str(t).lower()
                    if doc["type"] not in {"regular", "personal"}:
                        doc["type"] = "regular"

                    # Re-try validation after normalization
                    project = Project(**doc)
                except ValidationError:
                    # Final fallback: include legacy doc if user has raw access
                    try:
                        uid = str(doc.get("owner_id", "") or "")
                        pid = str(doc.get("project_id", "") or "")
                        ptype = str(doc.get("type", "") or "").lower()
                        is_personal = (ptype == "personal") or pid.startswith("OWN-")
                        raw_members = doc.get("members") or []
                        has_membership = any(str(getattr(m, "get", lambda k, d=None: d)("user_id", "")) == user_id
                                             if isinstance(m, dict) else False
                                             for m in raw_members)
                        allowed = False
                        if user_role == self.settings.role_hr:
                            allowed = True
                        elif is_personal:
                            allowed = (uid == user_id)
                        elif user_role == self.settings.role_manager:
                            allowed = (uid == user_id) or has_membership
                        elif user_role == self.settings.role_staff:
                            allowed = has_membership
                        if allowed:
                            projects.append(doc)  # allow dict fallback; route handles dicts
                            continue
                    except Exception:
                        pass
                    continue
            if hasattr(project, "can_access"):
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
            # Normalize legacy/seed data (e.g., members as strings) then retry
            try:
                # Normalize members: accept list of dicts or list of user_id strings
                members = doc.get("members", [])
                if isinstance(members, list):
                    fixed_members = []
                    for m in members:
                        if isinstance(m, dict):
                            uid = str(m.get("user_id", "") or "")
                            uname = str(m.get("user_name", f"User {uid}") if uid else m.get("user_name", ""))
                            role = str(m.get("role", "staff") or "staff").lower()
                            if role not in {"staff", "manager", "hr", "admin"}:
                                role = "staff"
                            fixed = {
                                "user_id": uid,
                                "user_name": uname,
                                "role": role,
                            }
                            if "added_date" in m:
                                fixed["added_date"] = m["added_date"]
                            fixed_members.append(fixed)
                        elif isinstance(m, str):
                            uid = str(m)
                            fixed_members.append({
                                "user_id": uid,
                                "user_name": f"User {uid}",
                                "role": "staff",
                            })
                        else:
                            continue
                    doc["members"] = fixed_members

                # Ensure simple strings for type/status with defaults
                t = doc.get("type", "regular") or "regular"
                doc["type"] = str(t).lower()
                s = doc.get("status", "active") or "active"
                doc["status"] = str(s).lower()

                project = Project(**doc)
            except ValidationError:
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