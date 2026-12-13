import os
import tempfile

_db = os.path.join(tempfile.mkdtemp(), "test.db")
os.environ.update(
    DATABASE_URL=f"sqlite:///{_db}",
    JWT_SECRET="test-secret-0123456789abcdef0123456789abcdef",
    COOKIE_SECURE="False",
    SMTP_USERNAME="x",
    SMTP_PASSWORD="x",
    SMTP_FROM_EMAIL="x@example.com",
    EMAIL_CONSOLE_ONLY="True",
    BOOTSTRAP_SUPERUSER_EMAIL="",
    BOOTSTRAP_SUPERUSER_PASSWORD="",
    WEEKEND_DAYS="5,6",
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.database import Base, SessionLocal, engine  # noqa: E402
from app.core.limiter import limiter  # noqa: E402
from app.core.security import get_password_hash  # noqa: E402
from app.main import app  # noqa: E402
from app.models.models import LeaveBalance, User  # noqa: E402

limiter.enabled = False


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    db = SessionLocal()
    for email, name, su in [("hr@x.com", "HR Admin", True), ("emp@x.com", "Emp One", False), ("emp2@x.com", "Emp Two", False)]:
        u = User(full_name=name, email=email, hashed_password=get_password_hash("Passw0rd!"), is_active=True, is_superuser=su)
        db.add(u)
        db.flush()
        db.add(LeaveBalance(user_id=u.id))
    db.commit()
    db.close()
    yield


def login(email: str, password: str = "Passw0rd!") -> TestClient:
    client = TestClient(app)
    r = client.post("/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return client


@pytest.fixture
def hr():
    return login("hr@x.com")


@pytest.fixture
def emp():
    return login("emp@x.com")
