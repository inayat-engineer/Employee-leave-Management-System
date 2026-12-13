from fastapi import APIRouter, Body, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.database import get_db
from app.core.deps import get_current_user, require_superuser
from app.core.limiter import limiter
from app.crud.leaves import (
    InsufficientLeaveBalanceError,
    InvalidLeaveTransitionError,
    approve_leave,
    count_working_days,
    create_leave,
    delete_leave,
    get_leave,
    has_overlapping_leave,
    list_leaves,
    list_leaves_for_user,
    reject_leave,
    remaining_balance,
)
from app.crud.notifications import create_notification, notify_all_superusers
from app.models.models import Leave, LeaveStatus, User
from app.schemas.leave import LeaveCreate, LeaveDecision, LeaveResponse

router = APIRouter(prefix="/leaves", tags=["Leaves"])


def _ensure_leave_access(current_user: User, leave: Leave) -> None:
    # 404, not 403 — see the identical note in employees.py::_ensure_employee_access.
    if not current_user.is_superuser and leave.employee_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Leave not found")


def _with_employee_name(leave: Leave) -> LeaveResponse:
    item = LeaveResponse.model_validate(leave)
    item.employee_name = leave.employee.full_name if leave.employee else None
    return item


@router.post("/", response_model=LeaveResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/hour")
def apply_leave(
    request: Request,
    leave_in: LeaveCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Lock the employee's own user row for the duration of this transaction.
    # Without this, two near-simultaneous submits (double-click, two tabs)
    # can both read "no overlap" before either has inserted its row, and
    # both get created — the check-then-insert is only safe if it's
    # serialized against the same employee's other in-flight requests.
    db.query(User).filter(User.id == current_user.id).with_for_update().one()

    if has_overlapping_leave(db, current_user.id, leave_in.start_date, leave_in.end_date):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You already have a pending or approved leave request that overlaps these dates.",
        )

    working_days = count_working_days(db, leave_in.start_date, leave_in.end_date)
    if working_days == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The selected dates fall entirely on weekends or public holidays.",
        )
    if (leave_in.end_date - leave_in.start_date).days > 90:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A single request cannot span more than 90 days.")

    # Early, friendly check. Approval re-checks under a row lock and stays
    # the authoritative gate, since balances can change in between.
    remaining = remaining_balance(db, current_user.id, leave_in.leave_type)
    if remaining is not None and working_days > remaining:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Not enough {leave_in.leave_type.value} leave: {working_days} working day(s) requested, {remaining} remaining.",
        )

    new_leave = Leave(
        employee_id=current_user.id,
        leave_type=leave_in.leave_type,
        start_date=leave_in.start_date,
        end_date=leave_in.end_date,
        reason=leave_in.reason,
        status=LeaveStatus.pending,
    )
    new_leave.days = working_days
    created = create_leave(db, new_leave)

    notify_all_superusers(
        db,
        message=f"{current_user.full_name} applied for {leave_in.leave_type.value.replace('_', ' ')} leave",
        link="/leave-requests",
        exclude_user_id=current_user.id,
    )

    return created


@router.get("/", response_model=list[LeaveResponse])
def read_all_leaves(
    db: Session = Depends(get_db),
    _: User = Depends(require_superuser),
    status_filter: LeaveStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
):
    leaves = list_leaves(db, status=status_filter, search=search, limit=limit)
    return [_with_employee_name(leave) for leave in leaves]


@router.get("/me", response_model=list[LeaveResponse])
def read_my_leaves(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    search: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
):
    return list_leaves_for_user(db, current_user.id, search=search, limit=limit)


@router.get("/{leave_id}", response_model=LeaveResponse)
def read_leave(
    leave_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    leave = get_leave(db, leave_id)
    if leave is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Leave not found")

    _ensure_leave_access(current_user, leave)
    return leave


@router.post("/{leave_id}/approve", response_model=LeaveResponse)
def approve_leave_request(
    request: Request,
    leave_id: int,
    decision: LeaveDecision | None = Body(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superuser),
):
    leave = get_leave(db, leave_id)
    if leave is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Leave not found")

    try:
        updated = approve_leave(db, leave, current_user.id, note=decision.note if decision else None)
    except InvalidLeaveTransitionError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    except InsufficientLeaveBalanceError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    create_notification(
        db,
        user_id=updated.employee_id,
        message=f"Your {updated.leave_type.value.replace('_', ' ')} leave request was approved",
        link="/leave-history",
    )
    record_audit(db, "leave_approved", actor=current_user, request=request, target_type="leave", target_id=updated.id)

    return updated


@router.post("/{leave_id}/reject", response_model=LeaveResponse)
def reject_leave_request(
    request: Request,
    leave_id: int,
    decision: LeaveDecision | None = Body(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superuser),
):
    leave = get_leave(db, leave_id)
    if leave is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Leave not found")

    try:
        updated = reject_leave(db, leave, current_user.id, note=decision.note if decision else None)
    except InvalidLeaveTransitionError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))

    create_notification(
        db,
        user_id=updated.employee_id,
        message=f"Your {updated.leave_type.value.replace('_', ' ')} leave request was rejected",
        link="/leave-history",
    )
    record_audit(db, "leave_rejected", actor=current_user, request=request, target_type="leave", target_id=updated.id)

    return updated


@router.delete("/{leave_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_leave(
    leave_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    leave = get_leave(db, leave_id)
    if leave is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Leave not found")

    _ensure_leave_access(current_user, leave)

    try:
        delete_leave(db, leave)
    except InvalidLeaveTransitionError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))