# MongoDB Backup & Restore

Simple scripts to backup and restore MongoDB collections for safe E2E testing.

## Setup

Install dependencies:
```bash
pip install -r requirements.txt
```

## Usage

### Backup Database
```bash
python backup.py
```
- Creates timestamped JSON backup in `backups/` folder
- Creates symlink to `backups/latest/` for easy access

### Restore Database
```bash
# Restore from latest backup
python restore.py

# Restore from specific backup
python restore.py backup_2024-11-01_14-30-00
```

### List Available Backups
```bash
# Windows
dir backups

# Mac/Linux
ls backups
```

## Configuration

Reads MongoDB connection from `backend/.env`:
```
MONGODB_URI=mongodb+srv://...
```

## Collections Backed Up

- comments
- notification_settings
- notifications
- projects
- subtasks
- tasks
- team_reports
- timesheets
