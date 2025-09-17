from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field


class Settings(BaseSettings):
    # API
    api_v1_prefix: str = "/api/v1"
    project_name: str = "FairPrice Project Management"
    debug: bool = True

    # Auth placeholders (no real Supabase dependency here)
    jwt_algorithm: str = "HS256"
    jwt_secret_key: str = "dev-placeholder-secret"  # not used for real verification yet

    # Deletion policy
    soft_delete_retention_days: int = Field(default=30, ge=1)

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()