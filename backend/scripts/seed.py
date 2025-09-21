#!/usr/bin/env python3
"""
Seed script for local/dev MongoDB.
- Creates indexes (idempotent)
- Inserts sample users/projects to quickly test the API

Usage:
  python backend/scripts/seed.py
or specify env:
  MONGODB_URI="mongodb://admin:admin123@localhost:27017/fairprice_db?authSource=admin" \
  MONGODB_DB="fairprice_db" \
  python backend/scripts/seed.py
"""

import os
from datetime import datetime
from pymongo import MongoClient, ASCENDING
from pymongo.errors import DuplicateKeyError

MONGODB_URI = os.getenv(
    "MONGODB_URI",
    "mongodb://admin:admin123@localhost:27017/fairprice_db?authSource=admin",
)
DB_NAME = os.getenv("MONGODB_DB", "fairprice_db")


def ensure_indexes(db):
    projects = db["projects"]
    projects.create_index([("project_id", ASCENDING)], unique=True)
    projects.create_index([("owner_id", ASCENDING)])
    projects.create_index([("members.user_id", ASCENDING)])
    projects.create_index([("deleted", ASCENDING)])
    projects.create_index([("permanent_deletion_date", ASCENDING)])
    projects.create_index([("status", ASCENDING)])

    tasks = db["tasks"]
    tasks.create_index([("task_id", ASCENDING)], unique=True)
    tasks.create_index([("project_id", ASCENDING)])


def upsert_project(db, project):
    existing = db.projects.find_one({"project_id": project["project_id"]})
    if existing:
        db.projects.update_one({"_id": existing["_id"]}, {"$set": project})
        return "updated"
    else:
        try:
            db.projects.insert_one(project)
            return "inserted"
        except DuplicateKeyError:
            return "skipped-duplicate"


def seed():
    client = MongoClient(MONGODB_URI)
    db = client[DB_NAME]
    ensure_indexes(db)

    now = datetime.utcnow()

    samples = [
        {
            "project_id": "PRJ-SEED1",
            "name": "Seed Project One",
            "description": "Initial seeded project",
            "status": "active",
            "owner_id": 20001,
            "owner_name": "Manager One",
            "members": [
                {"user_id": 10001, "user_name": "Staff One", "role": "staff", "added_date": now},
                {"user_id": 10002, "user_name": "Staff Two", "role": "staff", "added_date": now},
            ],
            "created_date": now,
            "updated_date": now,
            "deleted": False,
            "deletion_date": None,
            "permanent_deletion_date": None,
            "created_by": 20001,
            "updated_by": 20001,
        },
        {
            "project_id": "PRJ-SEED2",
            "name": "Seed Project Two",
            "description": "Another seeded project",
            "status": "on_hold",
            "owner_id": 20002,
            "owner_name": "Manager Two",
            "members": [{"user_id": 10003, "user_name": "Staff Three", "role": "staff", "added_date": now}],
            "created_date": now,
            "updated_date": now,
            "deleted": False,
            "deletion_date": None,
            "permanent_deletion_date": None,
            "created_by": 20002,
            "updated_by": 20002,
        },
    ]

    results = {"inserted": 0, "updated": 0, "skipped-duplicate": 0}
    for p in samples:
        res = upsert_project(db, p)
        results[res] += 1

    print("Seeding complete:")
    for k, v in results.items():
        print(f"  {k}: {v}")

    print("\nTest users (numeric IDs):")
    print("  Staff:   10001, 10002, 10003")
    print("  Manager: 20001, 20002")
    print("  HR:      30001")

    client.close()


if __name__ == "__main__":
    seed()