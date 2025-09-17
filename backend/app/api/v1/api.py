from fastapi import APIRouter
from app.api.v1.endpoints.projects import router as projects_router

api_router = APIRouter()

# Projects feature routes
api_router.include_router(projects_router, prefix="/projects", tags=["projects"])