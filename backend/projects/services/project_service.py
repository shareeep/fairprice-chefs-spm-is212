import logging
from datetime import datetime
from typing import Optional

from config import get_settings
from models.project import (
    Project,
    ProjectCreate,
    ProjectUpdate,
    generate_project_id,
)
from pydantic import ValidationError  # tolerate legacy/partial docs
from pymongo.errors import DuplicateKeyError
from utils.db import get_db

logger = logging.getLogger(__name__)


class ProjectService:
    """
    Service layer for Project operations.
    Note: Instantiate inside a Flask request/app context so get_db() can resolve.
    """

    def __init__(self):
        db = get_db()
        self.collection = db["projects"]
        self.tasks_collection = db["tasks"]
        self.notification_settings_collection=db["notification_settings"]
        self.settings = get_settings()

    def create_project(
        self, project_data: ProjectCreate, owner_id: str, owner_name: str
    ) -> Project:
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

        notification_settings_doc = {
            "project_id": project_id,
            "name": project_data.name,
            "owner_id": owner_id,
            "allowEmailTask": True,
            "allowInAppTask": True,
            "allowEmailDeadline": True,
            "allowInAppDeadline": True,
            "allowEmailComments": True,
            "allowInAppComments": True
        }

        try:
            self.collection.insert_one(project_doc)
            self.notification_settings_collection.insert_one(notification_settings_doc)
            return Project(**project_doc)

        except DuplicateKeyError:
            raise ValueError("Project ID collision, please try again")

    def get_or_create_personal_project(
        self, owner_id: str, owner_name: Optional[str] = None
    ) -> Project:
        """
        Get the personal project for a user, or create it if it doesn't exist.

        Rules:
        - project_id format: OWN-XXXXXX
        - type: 'personal'
        - no members list; only owner and HR can access
        - Each user should have exactly one personal project
        """
        # Find all personal projects for this user (oldest first for stable selection)
        docs = list(
            self.collection.find({"owner_id": owner_id, "type": "personal"}).sort(
                "created_date", 1
            )
        )

        # If found, attempt to return a valid/normalized one instead of creating new
        if docs:
            logging.info(
                f"Found {len(docs)} personal project(s) for user {owner_id}; validating/normalizing"
            )
            now = datetime.utcnow()
            for raw in docs:
                # Happy path: if it validates, return immediately
                try:
                    return Project(**raw)
                except ValidationError:
                    # Normalize legacy/malformed doc in-place and return the fixed one
                    try:
                        pid = str(raw.get("project_id", "") or "")
                        if not pid:
                            # Skip documents without project_id
                            continue

                        # Start with enforcing policy: personal projects should not track members
                        set_fields: dict = {}
                        set_fields["members"] = (
                            []
                        )  # enforce empty members for personal projects

                        # Ensure correct type/status
                        set_fields["type"] = "personal"
                        status = raw.get("status") or "active"
                        set_fields["status"] = str(status).lower()

                        # Ensure dates and audit fields exist
                        created_date = raw.get("created_date") or now
                        set_fields["created_date"] = created_date
                        set_fields["updated_date"] = now

                        # Ensure audit fields
                        set_fields["created_by"] = raw.get("created_by") or owner_id
                        set_fields["updated_by"] = owner_id

                        # Apply normalization atomically
                        self.collection.update_one(
                            {"project_id": pid}, {"$set": set_fields}
                        )

                        # Re-fetch and validate again
                        updated = self.collection.find_one({"project_id": pid})
                        if updated:
                            try:
                                logging.info(
                                    f"Normalized and using existing personal project {pid} for user {owner_id}"
                                )
                                return Project(**updated)
                            except ValidationError:
                                # If still invalid, continue to next doc
                                logging.warning(
                                    f"Post-normalization validation failed for personal project {pid}; trying next"
                                )
                                continue
                    except Exception as e:
                        logging.warning(
                            f"Failed to normalize personal project for user {owner_id}: {e}"
                        )
                        continue

            # If we got here, none of the existing docs could be normalized; proceed to create a new one
            logging.warning(
                f"No existing personal project could be normalized for user {owner_id}; creating a new one"
            )

        # Create a new personal project (only when no valid/normalizable doc exists)
        now = datetime.utcnow()
        project_id = generate_project_id(is_personal=True)
        display_name = owner_name or f"User {owner_id}"
        project_doc = {
            "project_id": project_id,
            "name": "Personal Tasks",
            "description": f"{display_name}'s personal workspace!",
            "status": "active",
            "owner_id": owner_id,
            "owner_name": display_name,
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
            logging.info(
                f"Successfully created personal project {project_id} for user {owner_id}"
            )
            return Project(**project_doc)
        except DuplicateKeyError:
            # Race: created concurrently; fetch and return by owner/type
            logging.warning(
                f"Race condition detected while creating personal project for user {owner_id}, fetching existing"
            )
            docs = list(
                self.collection.find({"owner_id": owner_id, "type": "personal"}).sort(
                    "created_date", 1
                )
            )
            if docs:
                # Try to return a valid/normalized one (same logic as above but short-circuited)
                for raw in docs:
                    try:
                        return Project(**raw)
                    except ValidationError:
                        try:
                            pid = str(raw.get("project_id", "") or "")
                            if not pid:
                                continue
                            self.collection.update_one(
                                {"project_id": pid},
                                {
                                    "$set": {
                                        "members": [],
                                        "type": "personal",
                                        "status": "active",
                                        "updated_date": datetime.utcnow(),
                                        "updated_by": owner_id,
                                    }
                                },
                            )
                            updated = self.collection.find_one({"project_id": pid})
                            if updated:
                                return Project(**updated)
                        except Exception:
                            continue
            # If nothing is found, re-raise
            raise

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
            and_clauses.append(
                {"$or": [{"deleted": False}, {"deleted": {"$exists": False}}]}
            )

        if status:
            and_clauses.append({"status": status})

        # Find project IDs where user has tasks (creator, owner, or assigned)
        # This ensures users see projects they're working on even if not in members array
        task_project_ids = set()
        if user_role != self.settings.role_hr:  # HR already sees everything
            task_query = {
                "$or": [
                    {"creatorId": user_id},
                    {"ownerId": user_id},
                    {"assigned_users": {"$in": [user_id]}},
                ]
            }

            logger.info(
                f"🔍 Querying tasks for user {user_id} with query: {task_query}"
            )

            tasks_with_projects = self.tasks_collection.find(
                task_query, {"project_id": 1, "project": 1, "_id": 0}
            )

            task_count = 0
            for task_doc in tasks_with_projects:
                task_count += 1
                proj_id = task_doc.get("project_id") or task_doc.get("project")
                if proj_id:
                    task_project_ids.add(proj_id)
                    logger.info(f"  ✓ Found task with project_id: {proj_id}")
                else:
                    logger.warning(
                        f"  ⚠️ Task missing project_id/project field: {task_doc}"
                    )

            logger.info(
                f"🔍 Found {task_count} tasks for user {user_id} across {len(task_project_ids)} projects: {list(task_project_ids)}"
            )

            if not task_project_ids:
                logger.warning(f"⚠️ User {user_id} has no tasks in any projects")

        # Role access filters
        if user_role == self.settings.role_hr:
            role_clause = {}  # HR sees everything (subject to deleted filter)
        elif user_role == self.settings.role_manager:
            # Managers: own projects, membership projects, personal, OR projects with their tasks
            # Support both member formats: array of strings ["user_id"] OR array of objects [{"user_id": "..."}]
            or_conditions = [
                {"owner_id": user_id},
                {"members.user_id": user_id},  # Object format
                {"members": user_id},  # String format (legacy)
                {"owner_id": user_id, "type": "personal"},
            ]
            # Add projects where user has tasks
            if task_project_ids:
                or_conditions.append({"project_id": {"$in": list(task_project_ids)}})
            role_clause = {"$or": or_conditions}
        else:
            # Staff: membership projects, personal, OR projects with their tasks
            # Support both member formats: array of strings ["user_id"] OR array of objects [{"user_id": "..."}]
            or_conditions = [
                {"members.user_id": user_id},  # Object format
                {"members": user_id},  # String format (legacy)
                {"owner_id": user_id, "type": "personal"},
            ]
            # Add projects where user has tasks
            if task_project_ids:
                or_conditions.append({"project_id": {"$in": list(task_project_ids)}})
            role_clause = {"$or": or_conditions}

        if role_clause:
            and_clauses.append(role_clause)

        if len(and_clauses) == 0:
            query: dict = {}
        elif len(and_clauses) == 1:
            query = and_clauses[0]
        else:
            query = {"$and": and_clauses}

        logger.info(f"🔍 Final MongoDB query: {query}")
        logger.info(
            f"🔍 Task project IDs to include: {list(task_project_ids) if task_project_ids else 'None'}"
        )

        # Helper to convert a raw doc to an accessible Project (or allowed dict fallback), else None
        def _convert_if_accessible(doc: dict):
            try:
                proj = Project(**doc)
            except ValidationError:
                # Normalize legacy/seed data (roles casing, missing fields) then retry
                try:
                    members = doc.get("members", [])
                    if isinstance(members, list):
                        fixed_members = []
                        for m in members:
                            if isinstance(m, dict):
                                uid = str(m.get("user_id", "") or "")
                                uname = str(
                                    m.get("user_name", f"User {uid}")
                                    if uid
                                    else m.get("user_name", "")
                                )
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
                                fixed_members.append(
                                    {
                                        "user_id": uid,
                                        "user_name": f"User {uid}",
                                        "role": "staff",
                                    }
                                )
                            else:
                                continue
                        doc["members"] = fixed_members

                    # Ensure type is sane
                    t = doc.get("type", "regular") or "regular"
                    doc["type"] = str(t).lower()
                    if doc["type"] not in {"regular", "personal"}:
                        doc["type"] = "regular"

                    proj = Project(**doc)
                except ValidationError:
                    # Final fallback: include legacy doc if user has raw access
                    try:
                        uid = str(doc.get("owner_id", "") or "")
                        pid = str(doc.get("project_id", "") or "")
                        ptype = str(doc.get("type", "") or "").lower()
                        is_personal = (ptype == "personal") or pid.startswith("OWN-")
                        raw_members = doc.get("members") or []
                        has_membership = any(
                            (
                                str(
                                    getattr(m, "get", lambda k, d=None: d)(
                                        "user_id", ""
                                    )
                                )
                                == user_id
                                if isinstance(m, dict)
                                else False
                            )
                            for m in raw_members
                        )
                        allowed = False
                        if user_role == self.settings.role_hr:
                            allowed = True
                        elif is_personal:
                            allowed = uid == user_id
                        elif user_role == self.settings.role_manager:
                            allowed = (uid == user_id) or has_membership
                        elif user_role == self.settings.role_staff:
                            allowed = has_membership

                        # Also allow if user has tasks in this project
                        if not allowed and pid in task_project_ids:
                            allowed = True
                            logger.info(
                                f"  🔓 Granting access to {pid} via task-based membership"
                            )

                        if allowed:
                            return doc  # dict fallback
                    except Exception:
                        pass
                    return None

            # Access check for valid Project model
            # Allow if user has tasks in this project, OR if can_access returns True
            proj_id = doc.get("project_id", "")
            if proj_id in task_project_ids:
                logger.info(
                    f"  🔓 Granting access to {proj_id} via task-based membership"
                )
                return proj

            if hasattr(proj, "can_access") and proj.can_access(user_id, user_role):
                return proj

            logger.warning(
                f"  🔒 Access denied to {proj_id} (not in members, not owner, no tasks)"
            )
            return None

        # Accurate total: count only accessible/valid docs (prevents UI mismatch where total > visible)
        accessible_total = 0
        for d in self.collection.find(query):
            if _convert_if_accessible(d) is not None:
                accessible_total += 1

        logger.info(
            f"📊 Found {accessible_total} accessible projects (user: {user_id}, role: {user_role})"
        )

        # Page slice
        skip = (page - 1) * limit
        cursor = (
            self.collection.find(query)
            .sort("created_date", -1)  # newest first
            .skip(skip)
            .limit(limit)
        )

        projects = []
        for doc in cursor:
            converted = _convert_if_accessible(doc)
            if converted is not None:
                projects.append(converted)
                logger.info(
                    f"  ✓ Including project: {doc.get('project_id')} - {doc.get('name')}"
                )
            else:
                logger.warning(
                    f"  ✗ Filtered out project: {doc.get('project_id')} - {doc.get('name')} (access denied)"
                )

        logger.info(f"📦 Returning {len(projects)} projects to frontend")

        pages = (accessible_total + limit - 1) // limit

        return {
            "projects": projects,
            "pagination": {
                "page": page,
                "limit": limit,
                "total": accessible_total,
                "pages": pages,
            },
        }

    def get_project_by_id(
        self, project_id: str, user_id: str, user_role: str
    ) -> Optional[Project]:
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

        # Check if user has tasks in this project (task-based membership)
        has_tasks_in_project = False
        if user_role != self.settings.role_hr:  # HR already has access to everything
            task_query = {
                "$and": [
                    {"$or": [{"project_id": project_id}, {"project": project_id}]},
                    {
                        "$or": [
                            {"creatorId": user_id},
                            {"ownerId": user_id},
                            {"assigned_users": {"$in": [user_id]}},
                        ]
                    },
                ]
            }
            task_count = self.tasks_collection.count_documents(task_query)
            has_tasks_in_project = task_count > 0
            if has_tasks_in_project:
                logger.info(
                    f"🔓 User {user_id} has {task_count} tasks in project {project_id}"
                )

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
                            uname = str(
                                m.get("user_name", f"User {uid}")
                                if uid
                                else m.get("user_name", "")
                            )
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
                            fixed_members.append(
                                {
                                    "user_id": uid,
                                    "user_name": f"User {uid}",
                                    "role": "staff",
                                }
                            )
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

        # Allow access if user has tasks in this project OR normal can_access check passes
        if has_tasks_in_project:
            logger.info(
                f"✅ Granting access to project {project_id} via task-based membership"
            )
            return project

        if not project.can_access(user_id, user_role):
            logger.warning(
                f"🔒 Access denied to project {project_id} for user {user_id}"
            )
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
        allowed = {
            k: v for k, v in payload.items() if k in {"name", "description", "status"}
        }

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

    def remove_member(
        self, project_id: str, member_id: str, user_id: str, user_role: str
    ) -> bool:
        """
        Remove a member from a project.
        Only the project owner or HR can remove members.
        Cannot remove a member if they have active tasks in the project.

        Args:
            project_id: The project ID
            member_id: The user ID of the member to remove
            user_id: The requesting user's ID
            user_role: The requesting user's role

        Returns:
            True if the member was successfully removed, False otherwise

        Raises:
            ValueError: If the member has tasks in the project or access is denied
        """
        # Ensure IDs are strings
        member_id = str(member_id)
        project_id = str(project_id)
        user_id = str(user_id)
        
        logger.info(f"🗑️ Remove member: member_id={member_id}, project_id={project_id}, requested_by={user_id}")
        
        # Get the project and verify access
        project = self.get_project_by_id(project_id, user_id, user_role)
        if not project:
            raise ValueError(f"Project {project_id} not found or access denied")

        # Only owner or HR can remove members
        settings = get_settings()
        is_owner = project.owner_id == user_id
        is_hr = user_role == settings.role_hr
        if not (is_owner or is_hr):
            raise ValueError("Only project owner or HR can remove members")

        # Cannot remove yourself
        if member_id == user_id and not is_hr:
            raise ValueError("You cannot remove yourself from the project")

        # Check if member has any tasks in the project
        task_query = {
            "$and": [
                {"$or": [{"project_id": project_id}, {"project": project_id}]},
                {
                    "$or": [
                        {"creatorId": member_id},
                        {"ownerId": member_id},
                        {"assigned_users": {"$in": [member_id]}},
                    ]
                },
            ]
        }
        task_count = self.tasks_collection.count_documents(task_query)
        if task_count > 0:
            raise ValueError(
                f"Cannot remove member: they have {task_count} active task(s) in this project"
            )

        # Remove the member from the project
        logger.info(f"💾 Executing MongoDB $pull for member {member_id} from project {project_id}")
        
        # First, fetch the current project to see what's in the members array
        pre_project = self.collection.find_one({"project_id": project_id})
        logger.info(f"📋 BEFORE removal - members array: {pre_project.get('members', []) if pre_project else 'NOT FOUND'}")
        logger.info(f"📋 Members array type: {type(pre_project.get('members', []) if pre_project else [])}")
        if pre_project and pre_project.get('members'):
            logger.info(f"📋 First member type: {type(pre_project['members'][0])}")
        
        # The members array is stored as strings, not objects, so we need to pull the string directly
        result = self.collection.update_one(
            {"project_id": project_id},
            {
                "$pull": {"members": member_id},  # Pull the string value directly
                "$set": {
                    "updated_date": datetime.utcnow(),
                    "updated_by": user_id,
                },
            },
        )

        # Fetch the project again to verify the removal
        post_project = self.collection.find_one({"project_id": project_id})
        logger.info(f"📋 AFTER removal - members array: {post_project.get('members', []) if post_project else 'NOT FOUND'}")
        
        logger.info(f"✅ Member removal result: matched={result.matched_count}, modified={result.modified_count}")
        return result.modified_count > 0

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

    def restore_project(
        self, project_id: str, user_id: str, user_role: str
    ) -> Optional[Project]:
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

    def cleanup_duplicate_personal_projects(self) -> dict:
        """
        Clean up duplicate personal projects, keeping only the oldest one for each user.
        Returns a dictionary with statistics about the cleanup operation.
        """
        # Find all personal projects grouped by owner_id
        pipeline = [
            {"$match": {"type": "personal"}},
            {
                "$group": {
                    "_id": "$owner_id",
                    "projects": {
                        "$push": {
                            "project_id": "$project_id",
                            "created_date": "$created_date",
                        }
                    },
                    "count": {"$sum": 1},
                }
            },
            {"$match": {"count": {"$gt": 1}}},
        ]

        duplicates = list(self.collection.aggregate(pipeline))
        stats = {
            "users_with_duplicates": len(duplicates),
            "total_duplicates": 0,
            "deleted_projects": 0,
        }

        # For each user with duplicates, keep only the oldest project
        for user_data in duplicates:
            owner_id = user_data["_id"]
            projects = sorted(user_data["projects"], key=lambda x: x["created_date"])

            # Keep the oldest project (first in sorted list)
            keep_project_id = projects[0]["project_id"]
            # Delete all others
            project_ids_to_delete = [p["project_id"] for p in projects[1:]]

            stats["total_duplicates"] += len(project_ids_to_delete)

            # Delete the duplicate projects
            result = self.collection.delete_many(
                {"project_id": {"$in": project_ids_to_delete}}
            )
            stats["deleted_projects"] += result.deleted_count

            logging.info(
                f"Cleaned up {len(project_ids_to_delete)} duplicate personal projects for user {owner_id}, kept project {keep_project_id}"
            )

        return stats

    def verify_single_personal_project(self, owner_id: str) -> bool:
        """
        Verify that a user has exactly one personal project.
        Returns True if the user has exactly one personal project, False otherwise.
        """
        docs = list(self.collection.find({"owner_id": owner_id, "type": "personal"}))
        return len(docs) == 1

    def get_project_calendar_data(
        self,
        project_id: str,
        user_id: str,
        user_role: str,
        start_date: str,
        end_date: str,
    ) -> dict:
        """
        Get calendar data showing task counts per user per date for a project.
        Includes project tasks, subtasks, and recurring tasks.

        Args:
            project_id: The project ID
            user_id: The requesting user's ID
            user_role: The requesting user's role
            start_date: Start date in ISO format (YYYY-MM-DD)
            end_date: End date in ISO format (YYYY-MM-DD)

        Returns:
            dict: Calendar data with user task counts per date
        """
        # Verify project access
        project = self.get_project_by_id(project_id, user_id, user_role)
        if not project:
            raise ValueError("Project not found or access denied")

        # Get all project members including owner
        members = {}

        # Add owner
        members[project.owner_id] = {
            "user_id": project.owner_id,
            "user_name": project.owner_name,
            "role": "owner",
        }

        # Add members
        for member in project.members:
            members[member.user_id] = {
                "user_id": member.user_id,
                "user_name": member.user_name,
                "role": member.role,
            }

        # IMPORTANT: Add the current user if they're not already in members
        # This ensures the viewing user sees their own tasks even if they haven't been
        # explicitly added as a member yet (they have access to view, so show their tasks)
        if user_id not in members:
            members[user_id] = {
                "user_id": user_id,
                "user_name": f"You (User {user_id})",  # TODO: fetch real name from user service
                "role": user_role,
            }

        # Build query for tasks in date range
        from datetime import datetime

        try:
            start_dt = datetime.fromisoformat(start_date.replace("Z", "+00:00"))
            end_dt = datetime.fromisoformat(end_date.replace("Z", "+00:00"))
        except (ValueError, AttributeError):
            raise ValueError("Invalid date format. Use ISO format (YYYY-MM-DD)")

        # Query tasks for this project
        project_match = {"$or": [{"project_id": project_id}, {"project": project_id}]}

        # Query all tasks (tasks collection includes subtasks and recurring instances)
        all_tasks = list(self.tasks_collection.find(project_match, {"_id": 0}))

        # Aggregate task counts by user and date
        calendar_data = {}  # date -> user_id -> count

        for task in all_tasks:
            # Parse due date - handle multiple formats
            due_date = task.get("due_date")
            if not due_date:
                continue

            # Convert due date to datetime
            task_date = None
            if isinstance(due_date, datetime):
                task_date = due_date
            elif isinstance(due_date, str):
                # Try different date formats
                for fmt in [
                    "%Y-%m-%d",
                    "%d-%m-%Y",
                    "%Y-%m-%dT%H:%M:%S",
                    "%Y-%m-%dT%H:%M:%S.%fZ",
                ]:
                    try:
                        task_date = datetime.strptime(
                            due_date.split("T")[0] if "T" in due_date else due_date,
                            fmt.split("T")[0],
                        )
                        break
                    except (ValueError, AttributeError):
                        continue

            if not task_date:
                continue

            # Check if date is in range
            if not (start_dt.date() <= task_date.date() <= end_dt.date()):
                continue

            # Get all users associated with this task (assigned_users, creator, owner)
            # This matches the Timeline view logic
            user_ids_for_task = set()

            # Add assigned users
            assigned_users = task.get("assigned_users", [])
            if isinstance(assigned_users, str):
                assigned_users = [assigned_users]
            user_ids_for_task.update(assigned_users)

            # Add creator if present
            creator_id = task.get("creatorId")
            if creator_id:
                user_ids_for_task.add(creator_id)

            # Add owner if present
            owner_id = task.get("ownerId")
            if owner_id:
                user_ids_for_task.add(owner_id)

            # Count task for each associated user (creator, owner, or assigned)
            date_key = task_date.strftime("%Y-%m-%d")
            if date_key not in calendar_data:
                calendar_data[date_key] = {}

            for user_id_str in user_ids_for_task:
                # Add user to members if not already there (they have tasks)
                if user_id_str not in members:
                    members[user_id_str] = {
                        "user_id": user_id_str,
                        "user_name": f"User {user_id_str}",  # TODO: fetch real name
                        "role": "contributor",  # Not formally a member but has tasks
                    }

                if user_id_str not in calendar_data[date_key]:
                    calendar_data[date_key][user_id_str] = 0
                calendar_data[date_key][user_id_str] += 1

        # Format response
        result = {
            "project_id": project_id,
            "project_name": project.name,
            "start_date": start_date,
            "end_date": end_date,
            "members": list(members.values()),
            "calendar_data": calendar_data,
        }

        return result
