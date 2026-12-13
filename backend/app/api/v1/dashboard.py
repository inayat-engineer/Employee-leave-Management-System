from datetime import date, datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user, require_superuser
from app.models.models import AttendanceRecord, Leave, LeaveStatus, User
from app.schemas.dashboard import DashboardStats, LabelValue, MyDashboardStats

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


def _office_today() -> date:
    # Attendance rows are keyed by the office-local date.
    return datetime.now(ZoneInfo(settings.OFFICE_TIMEZONE)).date()

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def _monthly(leaves: list[Leave], year: int) -> list[LabelValue]:
    counts = [0] * 12
    for leave in leaves:
        if leave.start_date.year == year:
            counts[leave.start_date.month - 1] += 1
    return [LabelValue(label=m, value=c) for m, c in zip(MONTHS, counts)]


def _by_type(leaves: list[Leave]) -> list[LabelValue]:
    counts: dict[str, int] = {}
    for leave in leaves:
        counts[leave.leave_type.value] = counts.get(leave.leave_type.value, 0) + 1
    return [LabelValue(label=k, value=v) for k, v in sorted(counts.items(), key=lambda kv: -kv[1])]


@router.get("/", response_model=DashboardStats)
def read_dashboard_stats(
    db: Session = Depends(get_db),
    _: User = Depends(require_superuser),
):
    today = date.today()
    year_leaves = db.query(Leave).filter(Leave.start_date >= date(today.year, 1, 1)).all()
    by_status = dict(db.query(Leave.status, func.count(Leave.id)).group_by(Leave.status).all())
    departments = (
        db.query(User.department, func.count(User.id))
        .filter(User.is_active == True)  # noqa: E712
        .group_by(User.department)
        .all()
    )

    return DashboardStats(
        total_employees=db.query(User).count(),
        active_employees=db.query(User).filter(User.is_active == True).count(),  # noqa: E712
        leaves_pending=by_status.get(LeaveStatus.pending, 0),
        leaves_approved=by_status.get(LeaveStatus.approved, 0),
        leaves_rejected=by_status.get(LeaveStatus.rejected, 0),
        present_today=db.query(AttendanceRecord).filter(AttendanceRecord.work_date == _office_today()).count(),
        on_leave_today=db.query(func.count(func.distinct(Leave.employee_id)))
        .join(User, User.id == Leave.employee_id)
        .filter(
            User.is_active == True,  # noqa: E712
            Leave.status == LeaveStatus.approved,
            Leave.start_date <= today,
            Leave.end_date >= today,
        )
        .scalar()
        or 0,
        monthly=_monthly(year_leaves, today.year),
        by_type=_by_type(year_leaves),
        by_department=[LabelValue(label=d or "Unassigned", value=c) for d, c in departments],
    )


@router.get("/me", response_model=MyDashboardStats)
def read_my_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = date.today()
    leaves = db.query(Leave).filter(Leave.employee_id == current_user.id).all()
    year_leaves = [l for l in leaves if l.start_date.year == today.year]
    return MyDashboardStats(
        leaves_pending=sum(1 for l in leaves if l.status == LeaveStatus.pending),
        leaves_approved=sum(1 for l in leaves if l.status == LeaveStatus.approved),
        leaves_rejected=sum(1 for l in leaves if l.status == LeaveStatus.rejected),
        days_taken_this_year=sum((l.days or 0) for l in year_leaves if l.status == LeaveStatus.approved),
        monthly=_monthly(year_leaves, today.year),
        by_type=_by_type(year_leaves),
    )
