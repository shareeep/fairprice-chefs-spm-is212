import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

def get_mongodb_connection():
    """
    Establish MongoDB connection and return collections.
    Uses the SAME env vars and defaults as other services to avoid DB mismatches.
    """
    try:
        # Align with other services (tasks/subtasks) which use MONGODB_DB default "fairprice_db"
        MONGODB_URI = os.getenv("MONGODB_URI")
        MONGODB_DB = os.getenv("MONGODB_DB", "fairprice_db")

        if not MONGODB_URI:
            raise ValueError("MONGODB_URI environment variable is required but not set")

        client = MongoClient(MONGODB_URI)
        db = client[MONGODB_DB]

        tasks = db["tasks"]
        subtasks = db["subtasks"]

        print(f"✅ Connected to MongoDB database: {MONGODB_DB}", flush=True)
        return client, db, tasks, subtasks
    except Exception as e:
        print(f"❌ MongoDB connection failed: {str(e)}", flush=True)
        raise