#!/usr/bin/env python3
"""
MongoDB Restore - Restore collections from JSON backup files
"""

import os
import sys
import json
from pathlib import Path
from pymongo import MongoClient
from dotenv import load_dotenv

# Load .env from backend directory (parent of mongo-backup)
env_path = Path(__file__).parent.parent / '.env'
load_dotenv(env_path)

MONGO_URI = os.getenv('MONGODB_URI')
DB_NAME = os.getenv('MONGODB_DB', 'fairprice_db')
BACKUP_DIR = Path(__file__).parent / 'backups'

COLLECTIONS = [
    'comments',
    'notification_settings',
    'notifications',
    'projects',
    'subtasks',
    'tasks',
    'team_reports',
    'timesheets',
]

def restore(backup_name='latest'):
    print(f'\n[RESTORE] Restoring MongoDB from: {backup_name}\n')
    
    backup_folder = BACKUP_DIR / backup_name
    if not backup_folder.exists():
        print(f'[ERROR] Backup not found: {backup_folder}')
        sys.exit(1)
    
    if not MONGO_URI:
        print('[ERROR] MONGODB_URI not found in backend/.env')
        sys.exit(1)
    
    client = MongoClient(MONGO_URI)
    db = client[DB_NAME]
    
    total = 0
    for name in COLLECTIONS:
        file_path = backup_folder / f'{name}.json'
        if not file_path.exists():
            print(f'[WARN] {name}: no backup file')
            continue
        
        try:
            docs = json.loads(file_path.read_text(encoding='utf-8'))
            if not docs:
                continue
            
            collection = db[name]
            deleted = collection.delete_many({}).deleted_count
            collection.insert_many(docs)
            print(f'[OK] {name}: restored {len(docs)} docs (cleared {deleted})')
            total += len(docs)
        except Exception as e:
            print(f'[ERROR] {name}: {e}')
    
    print(f'\n[SUCCESS] Restored {total} documents\n')
    client.close()

if __name__ == '__main__':
    backup_name = sys.argv[1] if len(sys.argv) > 1 else 'latest'
    restore(backup_name)
