"""Конфигурация приложения. Все значения читаются из переменных окружения (.env)."""
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Основное.
    APP_NAME: str = "Корпоративная система бронирования"
    DATABASE_URL: str = "sqlite:///./booking.db"
    FRONTEND_ORIGIN: str = "http://localhost:5173"

    # Безопасность / JWT.
    SECRET_KEY: str = "super_secret_key"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 8

    # Стартовый администратор (создаётся при первом запуске).
    FIRST_ADMIN_EMAIL: str = "admin@example.com"
    FIRST_ADMIN_PASSWORD: str = "admin123"
    FIRST_ADMIN_NAME: str = "Администратор"

    # SMTP (email-уведомления).
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM: str = "noreply@example.com"
    SMTP_TLS: bool = True
    SMTP_VERIFY_CERT: bool = True

    # Telegram.
    TELEGRAM_BOT_TOKEN: Optional[str] = None


settings = Settings()
