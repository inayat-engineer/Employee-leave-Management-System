"""
Fills an EMPTY local database with demo employees, leaves, holidays and
attendance so every screen has something to show.

    DEMO_SEED=1 python -m scripts.seed_demo

Refuses to run unless DEMO_SEED=1 and refuses to touch a database that
already has more than one user. Never run against production.
"""
import os
import sys

from app.core.config import settings
from app.core.bootstrap import bootstrap_superuser
from app.core.database import SessionLocal
from app.core.demo_seed import DEMO_PASSWORD, seed
from app.models.models import User


def main() -> None:
    if os.environ.get("DEMO_SEED") != "1":
        sys.exit("Refusing to seed: set DEMO_SEED=1 to confirm this is a throwaway database.")

    bootstrap_superuser()
    db = SessionLocal()
    try:
        if db.query(User).count() > 1:
            sys.exit("Refusing to seed: database already has users.")
        count = seed(db)
    finally:
        db.close()
    print(f"Seeded {count} employees. HR login: {settings.BOOTSTRAP_SUPERUSER_EMAIL}; employees use password {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()
