import os
import sys
from pymongo import MongoClient
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

def init_mongodb():
    """Initialize MongoDB connection at startup"""
    print("🔄 Initializing MongoDB connection...", flush=True)
    
    # Use environment variables for MongoDB configuration
    mongodb_uri = os.getenv("MONGODB_URI")
    mongodb_db = os.getenv("MONGODB_DB", "fairprice_db")

    # Validate required environment variables
    if not mongodb_uri:
        raise ValueError("MONGODB_URI environment variable is required but not set")

    print(f"📍 MongoDB database: {mongodb_db}", flush=True)
    print("🔐 MongoDB URI loaded from environment", flush=True)
    
    # Try different connection configurations
    connection_attempts = [
        {
            "name": "Standard SRV configuration",
            "config": {
                "serverSelectionTimeoutMS": 5000,
                "connectTimeoutMS": 5000,
                "socketTimeoutMS": 5000,
                "maxPoolSize": 10,
                "retryWrites": True
            }
        },
        {
            "name": "Fallback with basic configuration",
            "config": {
                "serverSelectionTimeoutMS": 3000,
                "connectTimeoutMS": 3000,
                "maxPoolSize": 5
            }
        }
    ]
    
    for attempt in connection_attempts:
        try:
            print(f"🔧 Trying {attempt['name']}...", flush=True)
            
            client = MongoClient(mongodb_uri, **attempt['config'])
            db = client[mongodb_db]
            tasks_collection = db['tasks']
            subtasks=db['subtasks']
            
            # Test connection
            client.admin.command('ping')
            print(f"✅ Successfully connected to MongoDB using {attempt['name']}!", flush=True)
            
            return client, db, tasks_collection, subtasks
            
        except Exception as e:
            print(f"❌ {attempt['name']} failed: {str(e)[:100]}...", flush=True)
            continue
    
    # If all attempts failed, raise an error
    raise ConnectionError("❌ Failed to connect to MongoDB after all attempts")

def get_mongodb_connection():
    """Get MongoDB connection with error handling"""
    try:
        return init_mongodb()
    except Exception as e:
        print(f"💥 Critical MongoDB connection error: {e}", flush=True)
        sys.exit(1)
