import logging
import os

from flask import Flask, current_app
from pymongo import ASCENDING, MongoClient
from pymongo.database import Database
from pymongo.errors import PyMongoError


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

    # Use a short server selection timeout so startup doesn't hang for long
    connect_timeout_ms = int(os.getenv("MONGODB_CONNECT_TIMEOUT_MS", "5000"))

    client = MongoClient(mongo_uri, serverSelectionTimeoutMS=connect_timeout_ms)

    db = None
    try:
        # Force a quick connection attempt; if this fails, we log and continue startup
        client.admin.command("ping")

        db = client[db_name]

        # Ensure indexes for performance and integrity
        projects = db["projects"]
        projects.create_index(
            [("project_id", ASCENDING)],
            name="project_id_unique_non_null",
            unique=True,
            partialFilterExpression={"project_id": {"$type": "string"}},
        )
        projects.create_index([("owner_id", ASCENDING)])
        projects.create_index([("type", ASCENDING)])
        projects.create_index([("owner_id", ASCENDING), ("type", ASCENDING)])
        projects.create_index([("members.user_id", ASCENDING)])
        projects.create_index([("deleted", ASCENDING)])
        projects.create_index([("permanent_deletion_date", ASCENDING)])
        projects.create_index([("status", ASCENDING)])

        tasks = db["tasks"]
        tasks.create_index(
            [("task_id", ASCENDING)],
            name="task_id_unique_non_null",
            unique=True,
            partialFilterExpression={"task_id": {"$type": "string"}},
        )
        tasks.create_index([("project_id", ASCENDING)])

        # Log success
        getattr(app, "logger", logging.getLogger(__name__)).info(
            "MongoDB connected and indexes ensured"
        )
    except PyMongoError as e:
        # Do not crash the app; expose connectivity via /health/db
        getattr(app, "logger", logging.getLogger(__name__)).error(
            f"MongoDB initialization failed: {e}"
        )
    finally:
        # Attach to app for global access (db may be None if connection failed)
        app.mongo_client = client  # type: ignore[attr-defined]
        app.mongo_db = db  # type: ignore[attr-defined]


def get_db() -> Database:
    """
    Retrieve the active MongoDB Database from the Flask app context.
    """
    db: Database = getattr(current_app, "mongo_db", None)  # type: ignore[assignment]
    if db is None:
        raise RuntimeError(
            "MongoDB is not initialized. Call init_db(app) during app startup."
        )
    return db
