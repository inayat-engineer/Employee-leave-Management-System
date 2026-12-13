from fastapi import Request
from sqlalchemy.orm import Session

from app.core.limiter import get_real_client_ip
from app.models.models import AuditLog, User


def record_audit(
    db: Session,
    action: str,
    actor: User | None = None,
    request: Request | None = None,
    target_type: str | None = None,
    target_id: int | None = None,
    detail: str | None = None,
    actor_email: str | None = None,
    commit: bool = True,
) -> None:
    """Append one audit entry. Never raises into the caller's request."""
    try:
        db.add(
            AuditLog(
                actor_id=actor.id if actor else None,
                actor_email=(actor.email if actor else actor_email),
                action=action,
                target_type=target_type,
                target_id=target_id,
                detail=(detail or "")[:255] or None,
                ip_address=get_real_client_ip(request) if request else None,
            )
        )
        if commit:
            db.commit()
    except Exception:  # pragma: no cover - auditing must not break the action itself
        db.rollback()
