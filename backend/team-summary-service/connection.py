import os
from typing import Tuple

from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()


def get_mongodb_connection() -> Tuple[MongoClient, "Database", "Collection", "Collection", "Collection"]:
    """Return a Mongo client and the collections needed for team summaries."""
    mongodb_uri = os.getenv("MONGODB_URI")
    mongodb_db = os.getenv("MONGODB_DB", "fairprice_db")

    if not mongodb_uri:
        raise ValueError("MONGODB_URI environment variable is required but not set")

    client: MongoClient = MongoClient(mongodb_uri)
    db = client[mongodb_db]

    tasks = db["tasks"]
    projects = db["projects"]
    index = db["team_reports_index"]

    return client, db, tasks, projects, index
