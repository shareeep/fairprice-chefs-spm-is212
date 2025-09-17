# Database Integration Plan - Post Schema Availability

## Overview
This document outlines the steps to integrate the actual MongoDB database and Supabase authentication once the schemas are finalized by the team.

## Prerequisites
Before starting integration:
- [ ] MongoDB schema finalized
- [ ] Supabase authentication setup complete
- [ ] Database connection strings available
- [ ] User roles and permissions defined in Supabase

## Phase 1: Database Connection Setup

### 1.1 MongoDB Connection
```python
# backend/app/db/mongodb.py
from motor.motor_asyncio import AsyncIOMotorClient
from typing import Optional
import os

class MongoDB:
    client: Optional[AsyncIOMotorClient] = None
    database = None

async def connect_to_mongo():
    MongoDB.client = AsyncIOMotorClient(os.getenv("MONGODB_URL"))
    MongoDB.database = MongoDB.client[os.getenv("MONGODB_DATABASE")]
    
async def close_mongo_connection():
    if MongoDB.client:
        MongoDB.client.close()
```

### 1.2 Supabase Integration
```python
# backend/app/core/supabase.py
from supabase import create_client, Client
import os

def get_supabase_client() -> Client:
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_ANON_KEY")
    return create_client(url, key)
```

## Phase 2: Repository Implementation

### 2.1 Replace Mock Repository with MongoDB Repository

**Current Mock Implementation:**
```python
# backend/app/services/mock_project_repository.py
class MockProjectRepository:
    async def get_user_projects(self, user_id: str) -> List[Project]:
        # Mock implementation
        pass
```

**Replace with MongoDB Implementation:**
```python
# backend/app/repositories/project_repository.py
from motor.motor_asyncio import AsyncIOMotorDatabase
from typing import List, Optional
from datetime import datetime, timedelta

class ProjectRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.projects
        
    async def get_user_projects(self, user_id: str) -> List[Project]:
        """Get all projects where user is owner or member"""
        query = {
            "$or": [
                {"owner_id": user_id},
                {"member_ids": user_id}
            ],
            "is_deleted": False
        }
        
        cursor = self.collection.find(query)
        projects = await cursor.to_list(length=None)
        return [Project(**project) for project in projects]
    
    async def soft_delete_project(self, project_id: str, user_id: str) -> bool:
        """Soft delete a project"""
        now = datetime.utcnow()
        permanent_deletion = now + timedelta(days=30)
        
        result = await self.collection.update_one(
            {"_id": project_id, "owner_id": user_id},
            {
                "$set": {
                    "is_deleted": True,
                    "deleted_at": now,
                    "deleted_by": user_id,
                    "permanent_deletion_date": permanent_deletion,
                    "status": "deleted",
                    "updated_at": now
                },
                "$inc": {"version": 1}
            }
        )
        
        return result.modified_count > 0
```

## Phase 3: Authentication Integration

### 3.1 JWT Verification with Supabase
```python
# backend/app/middleware/auth.py
from fastapi import HTTPException, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
import os

security = HTTPBearer()

async def verify_token(credentials: HTTPAuthorizationCredentials = Security(security)):
    token = credentials.credentials
    
    try:
        # Verify with Supabase JWT secret
        payload = jwt.decode(
            token,
            os.getenv("SUPABASE_JWT_SECRET"),
            algorithms=["HS256"],
            audience="authenticated"
        )
        
        return {
            "user_id": payload.get("sub"),
            "email": payload.get("email"),
            "role": payload.get("role", "member")
        }
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
```

## Phase 4: Database Migrations

### 4.1 Initial Schema Creation
```javascript
// migrations/001_create_projects_collection.js
db.createCollection("projects", {
    validator: {
        $jsonSchema: {
            bsonType: "object",
            required: ["name", "owner_id", "created_at", "status"],
            properties: {
                name: { bsonType: "string" },
                description: { bsonType: "string" },
                owner_id: { bsonType: "string" },
                member_ids: { bsonType: "array" },
                is_deleted: { bsonType: "bool" },
                deleted_at: { bsonType: "date" },
                deleted_by: { bsonType: "string" },
                permanent_deletion_date: { bsonType: "date" },
                status: { enum: ["active", "archived", "deleted"] },
                version: { bsonType: "int" },
                created_at: { bsonType: "date" },
                updated_at: { bsonType: "date" }
            }
        }
    }
});

// Create indexes
db.projects.createIndex({ "owner_id": 1 });
db.projects.createIndex({ "member_ids": 1 });
db.projects.createIndex({ "is_deleted": 1, "status": 1 });
db.projects.createIndex({ "permanent_deletion_date": 1 });
```

### 4.2 Tasks Collection Schema
```javascript
// migrations/002_create_tasks_collection.js
db.createCollection("tasks", {
    validator: {
        $jsonSchema: {
            bsonType: "object",
            required: ["title", "project_id", "created_by", "status"],
            properties: {
                title: { bsonType: "string" },
                description: { bsonType: "string" },
                project_id: { bsonType: "string" },
                assigned_to: { bsonType: "string" },
                created_by: { bsonType: "string" },
                status: { enum: ["todo", "in_progress", "review", "done"] },
                due_date: { bsonType: "date" },
                created_at: { bsonType: "date" },
                updated_at: { bsonType: "date" }
            }
        }
    }
});

db.tasks.createIndex({ "project_id": 1 });
db.tasks.createIndex({ "assigned_to": 1 });
db.tasks.createIndex({ "status": 1 });
```

## Phase 5: Change Streams for Real-time Updates

### 5.1 MongoDB Change Streams Setup
```python
# backend/app/services/change_stream_service.py
from motor.motor_asyncio import AsyncIOMotorDatabase
import asyncio
from typing import AsyncGenerator

class ChangeStreamService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        
    async def watch_projects(self) -> AsyncGenerator:
        """Watch for changes in projects collection"""
        pipeline = [
            {
                "$match": {
                    "operationType": {"$in": ["insert", "update", "delete"]},
                    "fullDocument.is_deleted": {"$ne": True}
                }
            }
        ]
        
        async with self.db.projects.watch(pipeline) as stream:
            async for change in stream:
                yield {
                    "type": change["operationType"],
                    "project_id": str(change["documentKey"]["_id"]),
                    "data": change.get("fullDocument")
                }
```

### 5.2 SSE Integration
```python
# backend/app/api/v1/endpoints/events.py
from fastapi import APIRouter, Depends
from sse_starlette.sse import EventSourceResponse
import json

router = APIRouter()

@router.get("/events")
async def stream_events(
    project_id: Optional[str] = None,
    current_user = Depends(verify_token)
):
    async def event_generator():
        async for change in change_stream_service.watch_projects():
            if project_id and change["project_id"] != project_id:
                continue
                
            # Check if user has access to this project
            if await has_project_access(change["project_id"], current_user["user_id"]):
                yield {
                    "event": "project_update",
                    "data": json.dumps(change)
                }
    
    return EventSourceResponse(event_generator())
```

## Phase 6: Background Jobs

### 6.1 Permanent Deletion Job
```python
# backend/app/jobs/cleanup_job.py
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from datetime import datetime

scheduler = AsyncIOScheduler()

@scheduler.scheduled_job('cron', hour=2, minute=0)  # Run daily at 2 AM
async def cleanup_deleted_projects():
    """Permanently delete projects past retention period"""
    
    # Find projects ready for permanent deletion
    query = {
        "is_deleted": True,
        "permanent_deletion_date": {"$lte": datetime.utcnow()}
    }
    
    projects = await MongoDB.database.projects.find(query).to_list(None)
    
    for project in projects:
        # Delete all related data
        await MongoDB.database.tasks.delete_many({"project_id": project["_id"]})
        await MongoDB.database.comments.delete_many({"project_id": project["_id"]})
        await MongoDB.database.activities.delete_many({"project_id": project["_id"]})
        
        # Delete the project
        await MongoDB.database.projects.delete_one({"_id": project["_id"]})
        
        print(f"Permanently deleted project: {project['_id']}")
```

## Phase 7: Testing with Real Database

### 7.1 Test Database Setup
```python
# backend/tests/conftest.py
import pytest
from motor.motor_asyncio import AsyncIOMotorClient
import os

@pytest.fixture
async def test_db():
    """Create test database for integration tests"""
    client = AsyncIOMotorClient(os.getenv("MONGODB_TEST_URL"))
    db = client.test_database
    
    yield db
    
    # Cleanup after tests
    await client.drop_database("test_database")
    client.close()
```

### 7.2 Integration Tests Update
```python
# backend/tests/integration/test_project_endpoints.py
import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_get_user_projects_with_real_db(test_db, authenticated_client):
    # Insert test data
    await test_db.projects.insert_many([
        {
            "name": "Test Project 1",
            "owner_id": "test_user_id",
            "is_deleted": False,
            "status": "active"
        },
        {
            "name": "Test Project 2",
            "member_ids": ["test_user_id"],
            "owner_id": "other_user",
            "is_deleted": False,
            "status": "active"
        }
    ])
    
    # Test endpoint
    response = await authenticated_client.get("/api/v1/projects")
    assert response.status_code == 200
    data = response.json()
    assert len(data["projects"]) == 2
```

## Phase 8: Performance Optimization

### 8.1 Database Indexes
```javascript
// Optimize query performance
db.projects.createIndex({ "owner_id": 1, "is_deleted": 1 });
db.projects.createIndex({ "member_ids": 1, "is_deleted": 1 });
db.projects.createIndex({ "permanent_deletion_date": 1 }, { expireAfterSeconds: 0 });
```

### 8.2 Connection Pooling
```python
# backend/app/db/mongodb.py
class MongoDB:
    client: Optional[AsyncIOMotorClient] = None
    
    @classmethod
    async def connect(cls):
        cls.client = AsyncIOMotorClient(
            os.getenv("MONGODB_URL"),
            maxPoolSize=50,
            minPoolSize=10,
            maxIdleTimeMS=30000
        )
```

## Phase 9: Monitoring & Logging

### 9.1 Structured Logging
```python
# backend/app/core/logging.py
import logging
import json

class JSONFormatter(logging.Formatter):
    def format(self, record):
        log_obj = {
            "timestamp": self.formatTime(record),
            "level": record.levelname,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
            "line": record.lineno
        }
        return json.dumps(log_obj)
```

### 9.2 Metrics Collection
```python
# backend/app/core/metrics.py
from prometheus_client import Counter, Histogram, generate_latest

# Define metrics
project_deletions = Counter('project_deletions_total', 'Total number of project deletions')
api_request_duration = Histogram('api_request_duration_seconds', 'API request duration')
```

## Checklist for Database Integration

### Pre-Integration
- [ ] Receive MongoDB connection string from team
- [ ] Receive Supabase configuration from team
- [ ] Review and understand final database schema
- [ ] Set up test database instance

### Integration Steps
- [ ] Update .env file with real connection strings
- [ ] Replace mock repositories with MongoDB implementations
- [ ] Integrate Supabase JWT verification
- [ ] Run database migrations
- [ ] Set up change streams
- [ ] Configure background jobs
- [ ] Update all tests to use test database

### Post-Integration
- [ ] Run full test suite
- [ ] Performance testing with real data
- [ ] Load testing for concurrent users
- [ ] Document any schema changes
- [ ] Update API documentation
- [ ] Deploy to staging environment

## Risk Mitigation

1. **Schema Changes**: Keep repository pattern to isolate database changes
2. **Connection Issues**: Implement retry logic and connection pooling
3. **Performance**: Add indexes based on query patterns
4. **Data Loss**: Implement comprehensive backup strategy
5. **Migration Failures**: Test migrations in staging first

## Timeline Estimate

| Task | Duration | Dependencies |
|------|----------|--------------|
| Database connection setup | 2 hours | Connection strings |
| Repository implementation | 4 hours | Final schema |
| Authentication integration | 2 hours | Supabase setup |
| Migration scripts | 2 hours | Schema finalized |
| Change streams setup | 3 hours | MongoDB replica set |
| Background jobs | 2 hours | None |
| Testing updates | 4 hours | All above |
| Performance optimization | 3 hours | Load testing |
| Documentation | 2 hours | All complete |

**Total Estimated Time**: 24 hours (3 working days)