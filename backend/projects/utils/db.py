import os
from flask import Flask, current_app
from pymongo import MongoClient, ASCENDING
from pymongo.database import Database


def init_db(app: Flask) -> None:
    """
    Initialize MongoDB connection and create required indexes.
    Stores:
      - app.mongo_client: MongoClient
      - app.mongo_db: Database
    Env:
      - MONGODB_URI (required in production; docker-compose provides a default)
      - MONGODB_DB (default: fairprice_db)
    """
    mongo_uri = os.getenv(
        "MONGODB_URI",
        # Fallback to example Atlas URI if nothing provided (dev-only)
        "mongodb://admin:admin123@mongodb:27017/fairprice_db?authSource=admin",
    )
    db_name = os.getenv("MONGODB_DB", "fairprice_db")

    client = MongoClient(mongo_uri)
    db = client[db_name]

    # Ensure indexes for performance and integrity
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

    # Attach to app for global access
    app.mongo_client = client  # type: ignore[attr-defined]
    app.mongo_db = db          # type: ignore[attr-defined]


def get_db() -> Database:
    """
    Retrieve the active MongoDB Database from the Flask app context.
    """
    db: Database = getattr(current_app, "mongo_db", None)  # type: ignore[assignment]
    if db is None:
        raise RuntimeError("MongoDB is not initialized. Call init_db(app) during app startup.")
    return db