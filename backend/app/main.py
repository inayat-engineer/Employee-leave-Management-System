from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from app.api.v1.attendance import router as attendance_router
from app.api.v1.audit import router as audit_router
from app.api.v1.auth import router as auth_router
from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.employees import router as employees_router
from app.api.v1.holidays import router as holidays_router
from app.api.v1.leaves import router as leaves_router
from app.api.v1.notifications import router as notifications_router
from app.core.bootstrap import bootstrap_superuser
from app.core.config import settings
from app.core.demo import DemoGuardMiddleware, router as demo_router
from app.core.limiter import limiter
from app.core.security_middleware import SecurityMiddleware


app = FastAPI(
    title="Employee Leave Management System",
    debug=settings.DEBUG,
    docs_url="/docs" if settings.ENABLE_DOCS else None,
    redoc_url="/redoc" if settings.ENABLE_DOCS else None,
    openapi_url="/openapi.json" if settings.ENABLE_DOCS else None,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(SecurityMiddleware)
if settings.DEMO_MODE:
    app.add_middleware(DemoGuardMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.CORS_ORIGINS.split(",") if origin.strip()],
    allow_credentials=True,
    # Explicit lists instead of "*": currently safe either way because
    # allow_origins is a concrete list (browsers won't honor credentialed
    # wildcard-origin CORS), but explicit methods/headers keep it safe even
    # if CORS_ORIGINS is ever loosened by mistake during debugging.
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(auth_router)
app.include_router(employees_router)
app.include_router(leaves_router)
app.include_router(holidays_router)
app.include_router(dashboard_router)
app.include_router(notifications_router)
app.include_router(attendance_router)
app.include_router(audit_router)
if settings.DEMO_MODE:
    app.include_router(demo_router)


@app.get("/health", tags=["Health"])
def health() -> dict:
    return {"status": "ok"}


@app.on_event("startup")
def on_startup() -> None:
    # Schema is owned by Alembic migrations now (see backend/alembic/), not
    # created here. Run `alembic upgrade head` before starting the app.
    bootstrap_superuser()
