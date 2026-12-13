import enum
from datetime import datetime, date

from sqlalchemy import (
    Column, Integer, String, Boolean, DateTime, Date, Text, Enum, ForeignKey, UniqueConstraint
)
from sqlalchemy.orm import relationship

from app.core.database import Base


class LeaveStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class LeaveType(str, enum.Enum):
    casual = "casual"
    sick = "sick"
    annual = "annual"
    wedding = "wedding"
    family_emergency = "family_emergency"
    personal = "personal"
    other = "other"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=True)
    department = Column(String(100), nullable=True)
    designation = Column(String(100), nullable=True)
    phone_number = Column(String(30), nullable=True)
    profile_picture_url = Column(String(255), nullable=True)
    joining_date = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True)
    is_superuser = Column(Boolean, default=False)
    invite_token = Column(String(255), nullable=True, unique=True, index=True)
    invite_token_expires_at = Column(DateTime, nullable=True)
    reset_token = Column(String(255), nullable=True, unique=True, index=True)
    reset_token_expires_at = Column(DateTime, nullable=True)

    # Bumped on every password change/reset. Embedded in issued JWTs ("ver"
    # claim) so bumping this instantly invalidates every previously issued
    # session token, even though tokens are otherwise stateless.
    token_version = Column(Integer, default=0, nullable=False)

    # Self-service email changes go through verification before they take
    # effect: `email` is only overwritten once the link sent to the *new*
    # address is clicked, so a hijacked session can't silently take over
    # the account's identity.
    pending_email = Column(String(150), nullable=True)
    email_change_token = Column(String(255), nullable=True, unique=True, index=True)
    email_change_token_expires_at = Column(DateTime, nullable=True)

    # Per-account brute-force protection. Counts consecutive failed logins;
    # once it reaches MAX_FAILED_LOGINS the account is locked until
    # `locked_until`. Complements the per-IP rate limit, which an attacker
    # rotating IPs could otherwise sidestep.
    failed_login_attempts = Column(Integer, default=0, nullable=False, server_default="0")
    locked_until = Column(DateTime, nullable=True)
    last_login_at = Column(DateTime, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    leave_balance = relationship(
        "LeaveBalance",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    # No delete-orphan cascade here on purpose: leave records are an audit
    # trail (see Leave model / delete_leave()), so deleting a User must
    # never silently cascade-delete their leave history. Employee deletion
    # is only permitted (see employees.py::delete_employee) once we've
    # explicitly confirmed no leave records exist for that user; if any
    # exist, the route rejects the delete and directs HR to deactivate
    # the account instead.
    leaves = relationship(
        "Leave",
        back_populates="employee",
        foreign_keys="Leave.employee_id",
    )


class LeaveBalance(Base):
    __tablename__ = "leave_balances"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, unique=True, index=True)
    casual_leave_total = Column(Integer, default=12, nullable=False)
    casual_leave_used = Column(Integer, default=0, nullable=False)
    sick_leave_total = Column(Integer, default=10, nullable=False)
    sick_leave_used = Column(Integer, default=0, nullable=False)
    annual_leave_total = Column(Integer, default=15, nullable=False)
    annual_leave_used = Column(Integer, default=0, nullable=False)

    user = relationship("User", back_populates="leave_balance")


class Leave(Base):
    __tablename__ = "leaves"

    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    leave_type = Column(Enum(LeaveType), default=LeaveType.casual, nullable=False)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    reason = Column(Text, nullable=False)
    status = Column(Enum(LeaveStatus), default=LeaveStatus.pending, nullable=False)
    approver_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    # Working days (weekends and public holidays excluded), fixed at the
    # moment of approval so later holiday edits can't change history.
    days = Column(Integer, nullable=True)
    decision_note = Column(String(255), nullable=True)
    decided_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    employee = relationship("User", back_populates="leaves", foreign_keys=[employee_id])
    approver = relationship("User", foreign_keys=[approver_id])


class Holiday(Base):
    __tablename__ = "holidays"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    date = Column(Date, nullable=False, unique=True, index=True)
    description = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    message = Column(String(255), nullable=False)
    link = Column(String(255), nullable=True)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", foreign_keys=[user_id])

class AttendanceStatus(str, enum.Enum):
    present = "present"
    late = "late"
    half_day = "half_day"


class AttendanceRecord(Base):
    """
    One row per employee per working day. The unique constraint on
    (user_id, work_date) is the real guarantee against double punch-ins;
    the route-level check only produces a friendly error message.

    All timestamps are server-generated UTC. The client never supplies a
    time, so an employee can't backdate a punch-in by editing a request.
    """

    __tablename__ = "attendance_records"
    __table_args__ = (UniqueConstraint("user_id", "work_date", name="uq_attendance_user_day"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    work_date = Column(Date, nullable=False, index=True)
    punch_in_at = Column(DateTime, nullable=False)
    punch_out_at = Column(DateTime, nullable=True)
    status = Column(Enum(AttendanceStatus), default=AttendanceStatus.present, nullable=False)
    worked_minutes = Column(Integer, nullable=True)
    # IP is kept for HR review of suspicious patterns (e.g. remote punches).
    punch_in_ip = Column(String(64), nullable=True)
    punch_out_ip = Column(String(64), nullable=True)
    note = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", foreign_keys=[user_id])


class AuditLog(Base):
    """
    Append-only record of security-relevant and HR actions. There is no
    update or delete route for this table on purpose.
    """

    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    actor_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor_email = Column(String(150), nullable=True)
    action = Column(String(64), nullable=False, index=True)
    target_type = Column(String(32), nullable=True)
    target_id = Column(Integer, nullable=True)
    detail = Column(String(255), nullable=True)
    ip_address = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
