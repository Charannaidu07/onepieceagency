from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "One Piece Agency API"
    FRONTEND_URL: str = "https://onepieceagency.in"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,https://onepieceagency.in,https://www.onepieceagency.in"

    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'onepiece_dev.db').as_posix()}"

    JWT_SECRET_KEY: str = "dev-secret-change-in-production-onepiece-agency"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    GOOGLE_CLIENT_ID: str = ""

    ADMIN_EMAIL: str = "admin@onepieceagency.in"
    ADMIN_PASSWORD: str = "ChangeMeAdmin123!"
    ADMIN_NAME: str = "One Piece Agency Admin"
    ADMIN_PHONE: str = "9581397831"

    AGENCY_ALERT_EMAIL: str = "charanedamalapati2005@gmail.com"
    AGENCY_ALERT_PHONES: str = "919581397831,917337475787"

    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""

    WHATSAPP_API_TOKEN: str = ""
    WHATSAPP_PHONE_NUMBER_ID: str = ""
    WHATSAPP_API_VERSION: str = "v20.0"

    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "One Piece Agency <noreply@onepieceagency.in>"
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASS: str = ""
    SMTP_USE_TLS: bool = True

    UPLOAD_DIR: str = str(BASE_DIR / "uploads")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def agency_phones_list(self) -> list[str]:
        return [p.strip() for p in self.AGENCY_ALERT_PHONES.split(",") if p.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
