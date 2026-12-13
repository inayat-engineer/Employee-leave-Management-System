"""
Public demo support: a guard that blocks actions unsafe on shared demo
accounts, and a nightly reset endpoint. Both are inert unless
settings.DEMO_MODE is on.
"""
import hmac
import logging
import re

from fastapi import APIRouter, Header, HTTPException, status
from sqlalchemy import text
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.demo_seed import seed

logger = logging.getLogger(__name__)

# (method, path regex) pairs that are refused in the public demo.
_BLOCKED = [
    ("POST", r"/employees/?"),  # create employee directly
    ("POST", r"/employees/invite"),
    ("PUT", r"/employees/[^/]+"),  # profile, email, password, deactivate
    ("DELETE", r"/employees/[^/]+"),
    ("POST", r"/employees/verify-email-change/.+"),
    ("POST", r"/auth/logout-all"),
    ("POST", r"/auth/accept-invite"),
    ("POST", r"/auth/forgot-password"),
    ("POST", r"/auth/reset-password"),
]
_BLOCKED_RE = [(method, re.compile(f"^{pattern}$")) for method, pattern in _BLOCKED]

DEMO_BLOCKED_DETAIL = "This action is turned off in the public demo, so the shared sample accounts stay usable for everyone."


def is_blocked(method: str, path: str) -> bool:
    return any(method == m and rx.match(path) for m, rx in _BLOCKED_RE)


class DemoGuardMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        root = request.scope.get("root_path", "")
        if root and path.startswith(root):
            path = path[len(root):] or "/"
        if is_blocked(request.method, path):
            return JSONResponse(status_code=status.HTTP_403_FORBIDDEN, content={"detail": DEMO_BLOCKED_DETAIL})
        return await call_next(request)


router = APIRouter(prefix="/demo", tags=["Demo"], include_in_schema=False)


def reset_demo_data() -> int:
    """Wipe every application table and reseed. Schema (and alembic_version) is untouched."""
    tables = [t.name for t in reversed(Base.metadata.sorted_tables)]
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            quoted = ", ".join(f'"{name}"' for name in tables)
            conn.execute(text(f"TRUNCATE {quoted} RESTART IDENTITY CASCADE"))
        else:
            for table in reversed(Base.metadata.sorted_tables):
                conn.execute(table.delete())
    db = SessionLocal()
    try:
        return seed(db)
    finally:
        db.close()


@router.get("/reset")
def reset(authorization: str | None = Header(default=None)) -> dict:
    secret = settings.CRON_SECRET
    if not settings.DEMO_MODE or not secret:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")
    if not authorization or not hmac.compare_digest(authorization, f"Bearer {secret}"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    count = reset_demo_data()
    logger.info("Demo data reset: %s employees", count)
    return {"status": "reset", "employees": count}
