from datetime import datetime
from zoneinfo import ZoneInfo
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    secret_key: str
    access_token_expire_minutes: int = 60

    openrouter_api_key: str = ""
    groq_api_key: str = ""
    retell_api_key: str = ""
    retell_webhook_secret: str = ""

    clinic_now: str = "2026-12-15T09:00:00+05:00"
    clinic_timezone: str = "Asia/Karachi"

    frontend_origin: str = "http://localhost:5173"
    app_env: str = "development"

    @property
    def clinic_tz(self) -> ZoneInfo:
        return ZoneInfo(self.clinic_timezone)

    @property
    def clinic_now_dt(self) -> datetime:
        return datetime.fromisoformat(self.clinic_now)


settings = Settings()
