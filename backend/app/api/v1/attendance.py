from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Request, status
from sqlalchemy import case, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user, require_superuser
from app.core.limiter import get_real_client_ip, limiter
from app.crud.leaves import weekend_days
from app.models.models import AttendanceRecord, AttendanceStatus, Holiday, Leave, LeaveStatus, User
from app.schemas.attendance import (
    AttendancePage,
    AttendanceResponse,
    AttendanceSummary,
    DayCount,
    MyAttendanceStats,
    PunchRequest,
    TodayStatus,
)

router = APIRouter(prefix="/attendance", tags=["Attendance"])

TZ = ZoneInfo(settings.OFFICE_TIMEZONE)


def _now_utc() -> datetime:
    """Naive UTC, matching how every other timestamp in this schema is stored."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _local_today() -> date:
    return datetime.now(TZ).date()


def _work_start() -> time:
    hours, minutes = settings.WORK_START_TIME.split(":")
    return time(int(hours), int(minutes))


def _late_after() -> time:
    start = datetime.combine(date.today(), _work_start()) + timedelta(minutes=settings.LATE_GRACE_MINUTES)
    return start.time()


def _is_on_leave(db: Session, user_id: int, day: date) -> bool:
    return (
        db.query(Leave.id)
        .filter(
            Leave.employee_id == user_id,
            Leave.status == LeaveStatus.approved,
            Leave.start_date <= day,
            Leave.end_date >= day,
        )
        .first()
        is not None
    )


def _holiday_name(db: Session, day: date) -> str | None:
    holiday = db.query(Holiday).filter(Holiday.date == day).first()
    return holiday.name if holiday else None


def _serialize(record: AttendanceRecord, include_ip: bool = False) -> AttendanceResponse:
    item = AttendanceResponse.model_validate(record)
    if record.user is not None:
        item.employee_name = record.user.full_name
        item.department = record.user.department
    if not include_ip:
        item.punch_in_ip = None
    return item


def _today_record(db: Session, user_id: int, day: date, lock: bool = False) -> AttendanceRecord | None:
    query = db.query(AttendanceRecord).filter(AttendanceRecord.user_id == user_id, AttendanceRecord.work_date == day)
    if lock:
        query = query.with_for_update()
    return query.first()


@router.get("/today", response_model=TodayStatus)
def read_today(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    today = _local_today()
    record = _today_record(db, current_user.id, today)
    return TodayStatus(
        server_time=_now_utc(),
        work_date=today,
        timezone=settings.OFFICE_TIMEZONE,
        work_start=settings.WORK_START_TIME,
        late_after=_late_after().strftime("%H:%M"),
        is_weekend=today.weekday() in weekend_days(),
        holiday_name=_holiday_name(db, today),
        on_leave=_is_on_leave(db, current_user.id, today),
        record=_serialize(record) if record else None,
    )


@router.post("/punch-in", response_model=AttendanceResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
def punch_in(
    request: Request,
    payload: PunchRequest | None = Body(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = _local_today()
    # Serialize concurrent punches from the same user (double click, two
    # tabs). The unique (user_id, work_date) constraint is the backstop.
    db.query(User).filter(User.id == current_user.id).with_for_update().one()

    if _today_record(db, current_user.id, today) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You have already punched in today.")

    if _is_on_leave(db, current_user.id, today):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are on approved leave today, so punch-in is disabled. Contact HR if this is wrong.",
        )

    now_utc = _now_utc()
    local_time = datetime.now(TZ).time()
    # Lateness only applies on scheduled working days; a weekend or holiday
    # punch is voluntary extra time, never "late".
    is_working_day = today.weekday() not in weekend_days() and _holiday_name(db, today) is None
    record = AttendanceRecord(
        user_id=current_user.id,
        work_date=today,
        punch_in_at=now_utc,
        status=AttendanceStatus.late if is_working_day and local_time > _late_after() else AttendanceStatus.present,
        punch_in_ip=get_real_client_ip(request)[:64],
        note=payload.note if payload else None,
    )
    db.add(record)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You have already punched in today.")
    db.refresh(record)
    record_audit(db, "punch_in", actor=current_user, request=request, target_type="attendance", target_id=record.id)
    return _serialize(record)


@router.post("/punch-out", response_model=AttendanceResponse)
@limiter.limit("10/minute")
def punch_out(
    request: Request,
    payload: PunchRequest | None = Body(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = _local_today()
    record = _today_record(db, current_user.id, today, lock=True)
    if record is None:
        # Allow closing a shift that started yesterday (night shift) if it
        # is still open and recent.
        cutoff = _now_utc() - timedelta(hours=18)
        record = (
            db.query(AttendanceRecord)
            .filter(
                AttendanceRecord.user_id == current_user.id,
                AttendanceRecord.punch_out_at.is_(None),
                AttendanceRecord.punch_in_at >= cutoff,
            )
            .with_for_update()
            .first()
        )
    if record is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You haven't punched in today.")
    if record.punch_out_at is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You have already punched out today.")

    now_utc = _now_utc()
    record.punch_out_at = now_utc
    record.worked_minutes = max(int((now_utc - record.punch_in_at).total_seconds() // 60), 0)
    record.punch_out_ip = get_real_client_ip(request)[:64]
    if record.worked_minutes < settings.HALF_DAY_MINUTES:
        record.status = AttendanceStatus.half_day
    if payload and payload.note:
        record.note = payload.note
    db.commit()
    db.refresh(record)
    record_audit(db, "punch_out", actor=current_user, request=request, target_type="attendance", target_id=record.id)
    return _serialize(record)


def _validate_range(start: date | None, end: date | None) -> tuple[date, date]:
    today = _local_today()
    end = end or today
    start = start or (end - timedelta(days=30))
    if start > end:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="start must be on or before end")
    if (end - start).days > 366:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Range cannot exceed one year")
    return start, end


@router.get("/me", response_model=list[AttendanceResponse])
def read_my_attendance(
    start: date | None = Query(default=None),
    end: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    start, end = _validate_range(start, end)
    records = (
        db.query(AttendanceRecord)
        .filter(
            AttendanceRecord.user_id == current_user.id,
            AttendanceRecord.work_date >= start,
            AttendanceRecord.work_date <= end,
        )
        .order_by(AttendanceRecord.work_date.desc())
        .all()
    )
    return [_serialize(r) for r in records]


@router.get("/me/stats", response_model=MyAttendanceStats)
def read_my_stats(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    today = _local_today()
    month_start = today.replace(day=1)
    records = (
        db.query(AttendanceRecord)
        .filter(AttendanceRecord.user_id == current_user.id, AttendanceRecord.work_date >= month_start)
        .all()
    )
    off = weekend_days()
    holidays = {h.date for h in db.query(Holiday.date).filter(Holiday.date >= month_start, Holiday.date <= today).all()}
    working_days = sum(
        1
        for i in range((today - month_start).days + 1)
        if (month_start + timedelta(days=i)).weekday() not in off and (month_start + timedelta(days=i)) not in holidays
    )
    total_minutes = sum(r.worked_minutes or 0 for r in records)
    closed = [r for r in records if r.worked_minutes is not None]
    # Rate is measured against scheduled working days only; punches on
    # weekends/holidays are extra and don't inflate it past 100%.
    present_days = sum(1 for r in records if r.work_date.weekday() not in off and r.work_date not in holidays)
    return MyAttendanceStats(
        month=today.strftime("%B %Y"),
        present_days=present_days,
        late_days=sum(1 for r in records if r.status == AttendanceStatus.late),
        half_days=sum(1 for r in records if r.status == AttendanceStatus.half_day),
        total_minutes=total_minutes,
        average_minutes=int(total_minutes / len(closed)) if closed else 0,
        working_days_so_far=working_days,
        attendance_rate=round(min(present_days / working_days, 1.0) * 100, 1) if working_days else 0.0,
    )


@router.get("/", response_model=AttendancePage)
def read_attendance(
    day: date | None = Query(default=None, alias="date"),
    user_id: int | None = Query(default=None),
    status_filter: AttendanceStatus | None = Query(default=None, alias="status"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    _: User = Depends(require_superuser),
):
    query = db.query(AttendanceRecord)
    if day is not None:
        query = query.filter(AttendanceRecord.work_date == day)
    if user_id is not None:
        query = query.filter(AttendanceRecord.user_id == user_id)
    if status_filter is not None:
        query = query.filter(AttendanceRecord.status == status_filter)
    total = query.count()
    records = (
        query.order_by(AttendanceRecord.work_date.desc(), AttendanceRecord.punch_in_at.asc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return AttendancePage(items=[_serialize(r, include_ip=True) for r in records], total=total)


@router.get("/summary", response_model=AttendanceSummary)
def read_attendance_summary(
    db: Session = Depends(get_db),
    _: User = Depends(require_superuser),
):
    today = _local_today()
    active_ids = {uid for (uid,) in db.query(User.id).filter(User.is_active == True).all()}  # noqa: E712
    today_records = db.query(AttendanceRecord).filter(AttendanceRecord.work_date == today).all()
    present_ids = {r.user_id for r in today_records}
    on_leave_ids = {
        uid
        for (uid,) in db.query(Leave.employee_id)
        .filter(Leave.status == LeaveStatus.approved, Leave.start_date <= today, Leave.end_date >= today)
        .all()
    } & active_ids

    trend_start = today - timedelta(days=13)
    rows = (
        db.query(
            AttendanceRecord.work_date,
            func.count(AttendanceRecord.id),
            func.sum(case((AttendanceRecord.status == AttendanceStatus.late, 1), else_=0)),
        )
        .filter(AttendanceRecord.work_date >= trend_start)
        .group_by(AttendanceRecord.work_date)
        .all()
    )
    by_day = {row[0]: (int(row[1] or 0), int(row[2] or 0)) for row in rows}
    trend = [
        DayCount(date=d, present=by_day.get(d, (0, 0))[0], late=by_day.get(d, (0, 0))[1])
        for d in (trend_start + timedelta(days=i) for i in range(14))
    ]

    is_working_day = today.weekday() not in weekend_days() and _holiday_name(db, today) is None
    return AttendanceSummary(
        work_date=today,
        is_working_day=is_working_day,
        active_employees=len(active_ids),
        present=len(present_ids & active_ids),
        late=sum(1 for r in today_records if r.status == AttendanceStatus.late),
        on_leave=len(on_leave_ids),
        # On weekends and holidays no one is expected in, so no one is absent.
        absent=max(len(active_ids - present_ids - on_leave_ids), 0) if is_working_day else 0,
        still_working=sum(1 for r in today_records if r.punch_out_at is None),
        trend=trend,
    )
