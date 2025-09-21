import os
from datetime import datetime
from pymongo import MongoClient

def main():
    uri = os.getenv("MONGODB_URI")
    db_name = os.getenv("MONGODB_DB", "fairprice_db")

    if not uri:
        print("[ERROR] MONGODB_URI is not set.")
        raise SystemExit(2)

    # Connect directly with MongoClient without creating indexes
    client = MongoClient(uri)
    db = client[db_name]

    # Ping the server
    result = db.command("ping")
    ok = result.get("ok", 0) == 1

    # Optionally list collections (non-fatal)
    try:
        collections = db.list_collection_names()
    except Exception:
        collections = []

    print({
        "status": "ok" if ok else "error",
        "db": db_name,
        "ping_ok": ok,
        "collections": collections,
        "time": datetime.utcnow().isoformat() + "Z"
    })

if __name__ == "__main__":
    main()