"""
Fills an EMPTY local database with demo employees, leaves, holidays and
attendance so every screen has something to show.

    DEMO_SEED=1 python -m scripts.seed_demo

Refuses to run unless DEMO_SEED=1 and refuses to touch a database that
already has more than one user. Never run against production.
"""
import os
import random
import sys
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from app.core.bootstrap import bootstrap_superuser
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import get_password_hash
from app.crud.leaves import count_working_days, weekend_days
from app.models.models import (
    AttendanceRecord,
    AttendanceStatus,
    AuditLog,
    Holiday,
    Leave,
    LeaveBalance,
    LeaveStatus,
    LeaveType,
    User,
)

DEMO_PASSWORD = "Employee2026"

PEOPLE = [
    ("Bilal Ahmed", "Engineering", "Senior Backend Engineer"),
    ("Sana Malik", "Engineering", "Frontend Engineer"),
    ("Usman Tariq", "Engineering", "DevOps Engineer"),
    ("Hira Siddiqui", "Design", "Product Designer"),
    ("Zain Raza", "Sales", "Account Executive"),
    ("Mahnoor Ali", "Sales", "Sales Lead"),
    ("Fahad Qureshi", "Finance", "Financial Analyst"),
    ("Areeba Shah", "Operations", "Operations Manager"),
    ("Hamza Iqbal", "Engineering", "QA Engineer"),
    ("Noor Fatima", "Design", "UX Researcher"),
]

REASONS = [
    "Family wedding in Lahore, need to travel",
    "Fever and doctor's advice to rest",
    "Annual family vacation to the northern areas",
    "Personal errands at the bank and NADRA office",
    "Child's school event and parent-teacher meeting",
    "Recovering from minor dental surgery",
    "Attending a cousin's mehndi and barat",
]


def main() -> None:
    if os.environ.get("DEMO_SEED") != "1":
        sys.exit("Refusing to seed: set DEMO_SEED=1 to confirm this is a throwaway database.")

    bootstrap_superuser()
    db = SessionLocal()
    if db.query(User).count() > 1:
        sys.exit("Refusing to seed: database already has users.")

    rng = random.Random(42)
    tz = ZoneInfo(settings.OFFICE_TIMEZONE)
    today = datetime.now(tz).date()
    off = weekend_days()

    hr = db.query(User).filter(User.is_superuser == True).first()  # noqa: E712
    hr.department, hr.designation = "People & Culture", "HR Manager"
    if not hr.leave_balance:
        db.add(LeaveBalance(user_id=hr.id))

    users = []
    for i, (name, dept, title) in enumerate(PEOPLE):
        first = name.split()[0].lower()
        u = User(
            full_name=name,
            email=f"{first}@leaveops.dev",
            hashed_password=get_password_hash(DEMO_PASSWORD),
            department=dept,
            designation=title,
            joining_date=today - timedelta(days=120 + i * 45),
            is_active=i != 9,  # one deactivated account
            phone_number=f"+92 300 {1000000 + i * 1371:07d}",
        )
        db.add(u)
        db.flush()
        db.add(LeaveBalance(user_id=u.id))
        users.append(u)
    db.flush()

    for name, offset in [("Kashmir Solidarity Day", -310), ("Pakistan Day", -263), ("Labour Day", -226), ("Independence Day", -120), ("Quaid-e-Azam Day", 12), ("New Year's Day", 19)]:
        db.add(Holiday(name=name, date=today + timedelta(days=offset), description="Public holiday"))
    db.flush()

    # Leaves spread across the year.
    types = [LeaveType.casual, LeaveType.sick, LeaveType.annual, LeaveType.wedding, LeaveType.personal, LeaveType.family_emergency]
    for u in users[:9]:
        for _ in range(rng.randint(2, 4)):
            start = date(today.year, rng.randint(1, max(today.month, 1)), rng.randint(1, 26))
            if start.weekday() in off:
                start += timedelta(days=2)
            end = start + timedelta(days=rng.choice([0, 0, 1, 2, 4]))
            lt = rng.choice(types)
            status = rng.choice([LeaveStatus.approved, LeaveStatus.approved, LeaveStatus.rejected, LeaveStatus.pending])
            days = count_working_days(db, start, end) or 1
            leave = Leave(employee_id=u.id, leave_type=lt, start_date=start, end_date=end, reason=rng.choice(REASONS),
                          status=status, days=days, created_at=datetime.combine(start, time(10)) - timedelta(days=5))
            if status != LeaveStatus.pending:
                leave.approver_id = hr.id
                leave.decided_at = leave.created_at + timedelta(days=1)
                leave.decision_note = "Enjoy your time off" if status == LeaveStatus.approved else "Clashes with the release week"
                if status == LeaveStatus.approved and lt in (LeaveType.casual, LeaveType.sick, LeaveType.annual):
                    bal = u.leave_balance or db.query(LeaveBalance).filter_by(user_id=u.id).first()
                    field = f"{lt.value}_leave_used"
                    setattr(bal, field, min(getattr(bal, field) + days, getattr(bal, f"{lt.value}_leave_total")))
            db.add(leave)

    # A couple of upcoming pending requests for the approval queue.
    for u, lt, d in [(users[1], LeaveType.annual, 9), (users[4], LeaveType.casual, 4), (users[6], LeaveType.sick, 2)]:
        start = today + timedelta(days=d)
        while start.weekday() in off:
            start += timedelta(days=1)
        db.add(Leave(employee_id=u.id, leave_type=lt, start_date=start, end_date=start + timedelta(days=1),
                     reason=rng.choice(REASONS), status=LeaveStatus.pending, days=count_working_days(db, start, start + timedelta(days=1))))
    # Someone on leave today.
    db.add(Leave(employee_id=users[7].id, leave_type=LeaveType.annual, start_date=today, end_date=today + timedelta(days=1),
                 reason="Annual family vacation to the northern areas", status=LeaveStatus.approved, approver_id=hr.id,
                 days=1, decided_at=datetime.utcnow() - timedelta(days=3)))

    # Attendance for the last 20 days (past days only; today is left to the demo).
    def utc(d: date, hh: int, mm: int) -> datetime:
        return datetime.combine(d, time(hh, mm), tzinfo=tz).astimezone(timezone.utc).replace(tzinfo=None)

    for back in range(20, 0, -1):
        d = today - timedelta(days=back)
        if d.weekday() in off:
            continue
        for u in [hr] + users[:9]:
            if rng.random() < 0.1:
                continue
            in_h = 8 if rng.random() < 0.75 else 9
            in_m = rng.randint(30, 59) if in_h == 8 else rng.randint(0, 40)
            pin = utc(d, in_h, in_m)
            worked = rng.choice([510, 495, 540, 470, 225]) + rng.randint(-20, 20)
            local_in = time(in_h, in_m)
            status = AttendanceStatus.late if local_in > time(9, 15) else AttendanceStatus.present
            if worked < settings.HALF_DAY_MINUTES:
                status = AttendanceStatus.half_day
            db.add(AttendanceRecord(user_id=u.id, work_date=d, punch_in_at=pin, punch_out_at=pin + timedelta(minutes=worked),
                                    worked_minutes=worked, status=status, punch_in_ip=f"10.0.4.{20 + u.id}"))
    # A few people already in today.
    for u, (hh, mm) in zip(users[:5], [(8, 52), (9, 3), (9, 27), (8, 41), (9, 11)]):
        if today.weekday() in off:
            break
        db.add(AttendanceRecord(user_id=u.id, work_date=today, punch_in_at=utc(today, hh, mm),
                                status=AttendanceStatus.late if time(hh, mm) > time(9, 15) else AttendanceStatus.present,
                                punch_in_ip=f"10.0.4.{20 + u.id}"))

    for action, who, detail in [("employee_invited", hr, "noor@leaveops.dev"), ("employee_deactivated", hr, None), ("login_failed", None, "unknown account")]:
        db.add(AuditLog(actor_id=who.id if who else None, actor_email=who.email if who else "intruder@example.com",
                        action=action, detail=detail, ip_address="203.0.113.7",
                        created_at=datetime.utcnow() - timedelta(hours=rng.randint(2, 50))))

    db.commit()
    print(f"Seeded {len(users)} employees. HR login: {settings.BOOTSTRAP_SUPERUSER_EMAIL}; employees use password {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()
