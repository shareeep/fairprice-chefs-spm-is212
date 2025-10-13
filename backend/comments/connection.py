import os
import sys
from pymongo import MongoClient
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

def init_mongodb():
    """Initialize MongoDB connection at startup"""
    print("🔄 Initializing MongoDB connection for Comments Service...", flush=True)
    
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
            
            # Test connection
            client.admin.command('ping')
            
            db = client[mongodb_db]
            comments = db["comments"]
            
            print("✅ Successfully connected to MongoDB!", flush=True)
            print(f"📦 Using database: {mongodb_db}", flush=True)
            print(f"📝 Comments collection: {comments.name}", flush=True)
            
            return client, db, comments
            
        except Exception as e:
            print(f"❌ Failed: {str(e)}", flush=True)
            if attempt == connection_attempts[-1]:
                print("💥 All connection attempts failed!", flush=True)
                raise
            print("⏭️  Trying next configuration...", flush=True)
            continue

def get_mongodb_connection():
    """Get MongoDB connection (initialize if needed)"""
    return init_mongodb()
