#!/usr/bin/env python3
"""
Quick cleanup script to drop the configured MongoDB database.
USE WITH CAUTION: this will irreversibly delete all data in the DB.

Usage (host):
  set "MONGODB_URI=mongodb://admin:admin123@localhost:27017/fairprice_db?authSource=admin"
  set "MONGODB_DB=fairprice_db"
  python backend/projects/scripts/cleanup_db.py

Usage (Docker container):
  docker exec -e MONGODB_URI="$MONGODB_URI" -e MONGODB_DB="$MONGODB_DB" -it projects-api python scripts/cleanup_db.py
"""

import os
from pymongo import MongoClient

def main():
    uri = os.getenv("MONGODB_URI")
    db_name = os.getenv("MONGODB_DB", "fairprice_db")

    if not uri:
        print("[ERROR] MONGODB_URI is not set.")
        raise SystemExit(2)

    client = MongoClient(uri)
    print(f"Dropping database: {db_name}")
    client.drop_database(db_name)
    print("Done.")

if __name__ == "__main__":
    main()