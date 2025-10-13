import os
from dataclasses import dataclass
from datetime import timedelta


@dataclass(frozen=True)
class Settings:
    # Flask / API
    api_port: int = int(os.getenv("API_PORT", "5000"))
    debug: bool = os.getenv("FLASK_DEBUG", "True").lower() == "true"
    secret_key: str = os.getenv("SECRET_KEY", "dev-secret-change-me")

    # Mongo
    mongodb_uri: str = os.getenv(
        "MONGODB_URI",
        "mongodb://admin:admin123@mongodb:27017/fairprice_db?authSource=admin",
    )
    mongodb_db: str = os.getenv("MONGODB_DB", "fairprice_db")

    # Soft delete retention (days)
    soft_delete_retention_days: int = int(os.getenv("SOFT_DELETE_RETENTION_DAYS", "30"))

    # RBAC roles
    role_staff: str = "staff"
    role_manager: str = "manager"
    role_hr: str = "hr"

    # Pagination
    default_page: int = 1
    default_limit: int = 20
    max_limit: int = 100

    # Service-to-service auth (Projects <-> Tasks)
    # Configure via environment: SERVICE_API_KEY=some-long-random-string
    service_api_key: str = os.getenv("SERVICE_API_KEY", "")

    @property
    def retention_delta(self) -> timedelta:
        return timedelta(days=self.soft_delete_retention_days)


_settings: Settings | None = None


def get_settings() -> Settings:
    global _settings
    if _settings is None:
        _settings = Settings()
    return _settings
