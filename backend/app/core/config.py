from functools import lru_cache
from pathlib import Path
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "One Piece Agency API"
    APP_ENV: str = "development"  # development | staging | production | test
    FRONTEND_URL: str = "http://localhost:5173"
    BACKEND_URL: str = "http://localhost:8000"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,https://onepieceagency.in,https://www.onepieceagency.in"

    DATABASE_URL: str = f"sqlite:///{(BACKEND_ROOT / 'onepiece_v2.db').as_posix()}"
    REDIS_URL: str = "redis://localhost:6379/0"

    SECRET_KEY: str = "dev-secret-key-change-in-production-at-least-32-chars"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"  # lax | none | strict

    ADMIN_EMAIL: str = "admin@onepieceagency.in"
    ADMIN_PASSWORD: str = "ChangeMeAdmin123!"
    ADMIN_NAME: str = "One Piece Agency Admin"
    ADMIN_PHONE: str = "9581397831"

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""

    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""
    RAZORPAY_MODE: str = "test"  # test | live

    WHATSAPP_ACCESS_TOKEN: str = ""
    WHATSAPP_PHONE_NUMBER_ID: str = ""
    WHATSAPP_BUSINESS_ACCOUNT_ID: str = ""
    WHATSAPP_VERIFY_TOKEN: str = "onepiece-wa-verify-token"
    META_APP_SECRET: str = ""
    META_GRAPH_API_VERSION: str = "v20.0"
    WHATSAPP_AGENCY_RECIPIENTS: str = "919581397831,917337475787"

    RESEND_API_KEY: str = ""
    BREVO_API_KEY: str = ""
    EMAIL_WEBHOOK_URL: str = ""
    EMAIL_WEBHOOK_SECRET: str = ""
    EMAIL_FROM: str = "One Piece Agency <onepieceagency95@gmail.com>"
    AGENCY_EMAIL_RECIPIENTS: str = "onepieceagency95@gmail.com"
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_USE_TLS: bool = True

    STORAGE_PROVIDER: str = "local"  # local | s3
    UPLOAD_DIR: str = str(BACKEND_ROOT / "uploads")
    S3_ENDPOINT_URL: str = ""
    S3_BUCKET: str = ""
    S3_ACCESS_KEY_ID: str = ""
    S3_SECRET_ACCESS_KEY: str = ""
    S3_REGION: str = "ap-south-1"

    NOTIFICATION_DRY_RUN: bool = True
    CELERY_TASK_ALWAYS_EAGER: bool = True

    @model_validator(mode="after")
    def validate_production_safety(self) -> "Settings":
        if self.DATABASE_URL.startswith("postgres://"):
            self.DATABASE_URL = self.DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)
        elif self.DATABASE_URL.startswith("postgresql://"):
            self.DATABASE_URL = self.DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)

        if self.APP_ENV == "production":
            if "change-in-production" in self.SECRET_KEY or len(self.SECRET_KEY) < 32:
                raise ValueError("Production requires a strong SECRET_KEY (>= 32 chars).")
            if self.DATABASE_URL.startswith("sqlite"):
                raise ValueError("Production requires PostgreSQL DATABASE_URL, not SQLite.")
            if not self.COOKIE_SECURE:
                raise ValueError("Production requires COOKIE_SECURE=true.")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def whatsapp_agency_list(self) -> list[str]:
        return [p.strip() for p in self.WHATSAPP_AGENCY_RECIPIENTS.split(",") if p.strip()]

    @property
    def email_agency_list(self) -> list[str]:
        return [e.strip() for e in self.AGENCY_EMAIL_RECIPIENTS.split(",") if e.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
