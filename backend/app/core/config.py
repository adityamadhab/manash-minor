from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    APP_NAME: str = "MailGuard AI"
    APP_ENV: str = "development"
    DEBUG: bool = False
    LOG_LEVEL: str = "INFO"

    DATABASE_URL: str = f"sqlite:///{(BACKEND_DIR / 'mailguard.db').as_posix()}"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    MAX_SUBJECT_LENGTH: int = 500
    MAX_SENDER_LENGTH: int = 320
    MAX_BODY_LENGTH: int = 100000
    MAX_REQUEST_BODY_BYTES: int = 262144  # 256 KB
    RATE_LIMIT_REQUESTS: int = 120
    RATE_LIMIT_WINDOW_SECONDS: int = 60

    SAVED_MODELS_DIR: str = "saved_models"
    REPORTS_DIR: str = "reports"
    DATASETS_DIR: str = "datasets"

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def saved_models_path(self) -> Path:
        p = Path(self.SAVED_MODELS_DIR)
        return p if p.is_absolute() else BACKEND_DIR / p

    @property
    def reports_path(self) -> Path:
        p = Path(self.REPORTS_DIR)
        return p if p.is_absolute() else BACKEND_DIR / p

    @property
    def datasets_path(self) -> Path:
        p = Path(self.DATASETS_DIR)
        return p if p.is_absolute() else BACKEND_DIR / p


@lru_cache
def get_settings() -> Settings:
    return Settings()
