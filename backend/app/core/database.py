from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import NullPool

from app.core.config import settings

_is_postgres = settings.DATABASE_URL.startswith("postgresql")
_engine_kwargs: dict = {"pool_pre_ping": True}
if _is_postgres:
    # Neon's pooled endpoint runs PgBouncer in transaction mode, where
    # server-side prepared statements can't be relied on.
    _engine_kwargs["connect_args"] = {"prepare_threshold": None}
if settings.BEHIND_VERCEL:
    # Serverless instances are frozen between requests; let the external
    # pooler own the connections instead of keeping a pool per instance.
    _engine_kwargs = {**_engine_kwargs, "poolclass": NullPool}
    _engine_kwargs.pop("pool_pre_ping")

engine = create_engine(settings.DATABASE_URL, **_engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
