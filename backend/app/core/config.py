import os

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str
    JWT_SECRET: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Set to False only for local http:// development. Must be True in any
    # real deployment — it stops the browser from ever sending the auth
    # cookie over a plain http connection.
    COOKIE_SECURE: bool = True

    # Controls Python traceback leakage in HTTP error responses.
    # Must be False in any deployed environment.
    DEBUG: bool = False

    # Controls Swagger/ReDoc visibility. Independent of DEBUG —
    # docs should stay visible even in a secure, non-debug deployment.
    ENABLE_DOCS: bool = True

    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USERNAME: str
    SMTP_PASSWORD: str
    SMTP_FROM_EMAIL: str
    SMTP_FROM_NAME: str = "LeaveOps HR"
    # Local dev only: log emails instead of sending them over SMTP.
    EMAIL_CONSOLE_ONLY: bool = False
    FRONTEND_URL: str = "http://localhost:5173"
    INVITE_TOKEN_EXPIRE_HOURS: int = 72
    RESET_TOKEN_EXPIRE_HOURS: int = 1
    EMAIL_CHANGE_TOKEN_EXPIRE_HOURS: int = 24

    # Comma-separated list of allowed frontend origins for CORS.
    # e.g. "http://localhost:5173,https://leaveops.yourcompany.com"
    CORS_ORIGINS: str = "http://localhost:5173"

    # One-time bootstrap for the first superuser on a fresh database.
    # Self-disables automatically once any user exists — safe to leave set.
    BOOTSTRAP_SUPERUSER_EMAIL: str | None = None
    BOOTSTRAP_SUPERUSER_PASSWORD: str | None = None
    BOOTSTRAP_SUPERUSER_FULL_NAME: str = "HR Admin"

    # --- Phase 2: attendance -------------------------------------------
    # Office timezone, used to decide which calendar day a punch belongs to
    # and whether it counts as late. Punch times always come from the server
    # clock, never from the client.
    OFFICE_TIMEZONE: str = "Asia/Karachi"
    WORK_START_TIME: str = "09:00"
    # Grace period after WORK_START_TIME before a punch-in is marked late.
    LATE_GRACE_MINUTES: int = 15
    # Full working day length; shorter shifts are flagged as half-day.
    FULL_DAY_MINUTES: int = 480
    # Weekday numbers (Mon=0 .. Sun=6) that are not working days. Used for
    # leave day counts and attendance reports.
    WEEKEND_DAYS: str = "5,6"
    HALF_DAY_MINUTES: int = 240

    # --- Brute-force protection (per account, on top of per-IP limits) ---
    MAX_FAILED_LOGINS: int = 5
    ACCOUNT_LOCK_MINUTES: int = 15

    # Comma-separated IPs of reverse proxies allowed to set X-Forwarded-For.
    # Only requests whose direct peer is in this list get their XFF header
    # trusted for rate limiting. Defaults cover the Docker bridge network.
    TRUSTED_PROXIES: str = "127.0.0.1,::1"
    # Trust any peer in private (RFC1918) ranges as a proxy. Safe in the
    # Docker deployment, where only nginx can reach the backend.
    TRUST_PRIVATE_PROXIES: bool = True

    # Set automatically on Vercel. Its edge overwrites X-Forwarded-For with
    # the real client IP, so the header can be trusted there.
    BEHIND_VERCEL: bool = os.environ.get("VERCEL") == "1"

    # --- Public demo deployment ------------------------------------------
    # Blocks actions that would let one visitor lock others out of the
    # shared demo accounts (password/email changes, deleting people,
    # "sign out everywhere") or send real email, and enables the nightly
    # reset endpoint. Never enable on a real deployment.
    DEMO_MODE: bool = False
    # Shared secret the scheduler sends as "Authorization: Bearer <secret>"
    # to /demo/reset. Vercel Cron sends CRON_SECRET this way automatically.
    CRON_SECRET: str | None = None

    @field_validator("DATABASE_URL")
    @classmethod
    def _use_psycopg_for_postgres(cls, value: str) -> str:
        # Hosted Postgres (Neon, Vercel) hands out postgres:// URLs; SQLAlchemy
        # needs the driver named explicitly.
        for prefix in ("postgres://", "postgresql://"):
            if value.startswith(prefix):
                return "postgresql+psycopg://" + value[len(prefix):]
        return value

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()