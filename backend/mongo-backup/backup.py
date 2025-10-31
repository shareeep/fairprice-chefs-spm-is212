#!/usr/bin/env python3
"""
MongoDB Backup - Simple backup of all collections to JSON files
"""

import os
import sys
import json
from datetime import datetime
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

def backup():
    print('\n[BACKUP] Backing up MongoDB...\n')
    
    if not MONGO_URI:
        print('[ERROR] MONGODB_URI not found in backend/.env')
        sys.exit(1)
    
    client = MongoClient(MONGO_URI)
    db = client[DB_NAME]
    
    BACKUP_DIR.mkdir(exist_ok=True)
    timestamp = datetime.now().strftime('%Y-%m-%d_%H-%M-%S')
    backup_folder = BACKUP_DIR / timestamp
    backup_folder.mkdir(exist_ok=True)
    
    total = 0
    for name in COLLECTIONS:
        try:
            docs = list(db[name].find({}))
            for doc in docs:
                if '_id' in doc:
                    doc['_id'] = str(doc['_id'])
            
            (backup_folder / f'{name}.json').write_text(
                json.dumps(docs, indent=2, default=str),
                encoding='utf-8'
            )
            print(f'[OK] {name}: {len(docs)} docs')
            total += len(docs)
        except Exception as e:
            print(f'[WARN] {name}: {e}')
    
    # Update "latest" pointer
    latest = BACKUP_DIR / 'latest'
    if latest.exists():
        import shutil
        shutil.rmtree(latest)
    import shutil
    shutil.copytree(backup_folder, latest)
    
    print(f'\n[SUCCESS] Backed up {total} documents to: {backup_folder.name}\n')
    client.close()

if __name__ == '__main__':
    backup()
