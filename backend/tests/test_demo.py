import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core import demo
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.models import AttendanceRecord, Leave, User


@pytest.mark.parametrize(
    "method,path",
    [
        ("POST", "/employees/invite"),
        ("POST", "/employees/"),
        ("PUT", "/employees/2"),
        ("DELETE", "/employees/2"),
        ("POST", "/auth/logout-all"),
        ("POST", "/auth/forgot-password"),
        ("POST", "/auth/reset-password"),
        ("POST", "/auth/accept-invite"),
        ("POST", "/employees/verify-email-change/abc"),
    ],
)
def test_guard_blocks_account_changes(method, path):
    assert demo.is_blocked(method, path)


@pytest.mark.parametrize(
    "method,path",
    [
        ("POST", "/auth/login"),
        ("POST", "/auth/logout"),
        ("GET", "/employees/"),
        ("GET", "/employees/me"),
        ("POST", "/leaves/"),
        ("POST", "/leaves/3/approve"),
        ("POST", "/attendance/punch-in"),
    ],
)
def test_guard_allows_the_demo_flow(method, path):
    assert not demo.is_blocked(method, path)


def _guarded_client() -> TestClient:
    app = FastAPI()
    app.add_middleware(demo.DemoGuardMiddleware)
    app.include_router(demo.router)

    @app.put("/employees/{user_id}")
    def update(user_id: int):
        return {"ok": True}

    return TestClient(app)


def test_guard_returns_403(monkeypatch):
    r = _guarded_client().put("/employees/1", json={"password": "x"})
    assert r.status_code == 403
    assert "public demo" in r.json()["detail"]


def test_reset_requires_demo_mode_and_secret(monkeypatch):
    client = _guarded_client()
    monkeypatch.setattr(settings, "DEMO_MODE", False)
    monkeypatch.setattr(settings, "CRON_SECRET", "s3cret")
    assert client.get("/demo/reset", headers={"Authorization": "Bearer s3cret"}).status_code == 404

    monkeypatch.setattr(settings, "DEMO_MODE", True)
    assert client.get("/demo/reset").status_code == 401
    assert client.get("/demo/reset", headers={"Authorization": "Bearer wrong"}).status_code == 401


def test_reset_wipes_and_reseeds(monkeypatch):
    monkeypatch.setattr(settings, "DEMO_MODE", True)
    monkeypatch.setattr(settings, "CRON_SECRET", "s3cret")
    monkeypatch.setattr(settings, "BOOTSTRAP_SUPERUSER_EMAIL", "hr@leaveops.dev")
    monkeypatch.setattr(settings, "BOOTSTRAP_SUPERUSER_PASSWORD", "LeaveOpsDemo2026")

    r = _guarded_client().get("/demo/reset", headers={"Authorization": "Bearer s3cret"})
    assert r.status_code == 200, r.text
    assert r.json()["employees"] == 10

    db = SessionLocal()
    try:
        emails = {u.email for u in db.query(User).all()}
        assert "hr@x.com" not in emails  # old data gone
        assert {"hr@leaveops.dev", "bilal@leaveops.dev"} <= emails
        assert db.query(Leave).count() > 0
        assert db.query(AttendanceRecord).count() > 0
    finally:
        db.close()

    # Running it again gives the same shape, not doubled data.
    _guarded_client().get("/demo/reset", headers={"Authorization": "Bearer s3cret"})
    db = SessionLocal()
    try:
        assert db.query(User).count() == 11
    finally:
        db.close()


def test_vercel_entry_strips_api_prefix():
    import vercel_app

    client = TestClient(vercel_app.app)
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/health").json() == {"status": "ok"}
    # Redirects built by Starlette keep the public /api prefix.
    r = client.get("/api/dashboard", follow_redirects=False)
    assert r.status_code == 307
    assert r.headers["location"].endswith("/api/dashboard/")


def test_guard_sees_route_path_behind_api_prefix(monkeypatch):
    app = FastAPI()
    app.add_middleware(demo.DemoGuardMiddleware)

    @app.put("/employees/{user_id}")
    def update(user_id: int):
        return {"ok": True}

    async def entry(scope, receive, send):
        if scope["type"] == "http" and scope["path"].startswith("/api/"):
            scope = {**scope, "root_path": "/api"}
        await app(scope, receive, send)

    assert TestClient(entry).put("/api/employees/1", json={}).status_code == 403
