from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.main import app
from tests.conftest import login


def next_weekday(d: date, weekday: int) -> date:
    return d + timedelta(days=(weekday - d.weekday()) % 7 or 7)


# ---------------- attendance ----------------

def test_punch_in_then_out(emp):
    today = emp.get("/attendance/today").json()
    assert today["record"] is None
    r = emp.post("/attendance/punch-in", json={})
    assert r.status_code == 201, r.text
    assert r.json()["status"] in ("present", "late")
    assert emp.post("/attendance/punch-in").status_code == 409  # no double punch
    r = emp.post("/attendance/punch-out")
    assert r.status_code == 200
    assert r.json()["worked_minutes"] == 0
    assert r.json()["status"] == "half_day"
    assert emp.post("/attendance/punch-out").status_code == 409


def test_client_cannot_supply_punch_time(emp):
    r = emp.post("/attendance/punch-in", json={"punch_in_at": "2020-01-01T08:00:00", "note": "hi"})
    assert r.status_code == 201
    assert not r.json()["punch_in_at"].startswith("2020")


def test_punch_out_without_punch_in(emp):
    assert emp.post("/attendance/punch-out").status_code == 409


def test_attendance_hr_only_endpoints(emp, hr):
    assert emp.get("/attendance/").status_code == 403
    assert emp.get("/attendance/summary").status_code == 403
    emp.post("/attendance/punch-in")
    summary = hr.get("/attendance/summary").json()
    assert summary["present"] == 1
    assert summary["active_employees"] == 3
    assert len(summary["trend"]) == 14
    page = hr.get("/attendance/").json()
    assert page["total"] == 1 and page["items"][0]["employee_name"] == "Emp One"


def test_employee_sees_only_own_attendance(emp):
    other = login("emp2@x.com")
    other.post("/attendance/punch-in")
    assert emp.get("/attendance/me").json() == []


def test_unauthenticated_blocked():
    c = TestClient(app)
    assert c.post("/attendance/punch-in").status_code == 401
    assert c.get("/audit-logs/").status_code == 401


# ---------------- leaves ----------------

def test_leave_days_skip_weekends(emp, hr):
    friday = next_weekday(date.today(), 4)
    monday = friday + timedelta(days=3)
    r = emp.post("/leaves/", json={"leave_type": "casual", "start_date": str(friday), "end_date": str(monday), "reason": "Family trip out of town"})
    assert r.status_code == 201, r.text
    assert r.json()["days"] == 2
    r = hr.post(f"/leaves/{r.json()['id']}/approve", json={"note": "Enjoy"})
    assert r.status_code == 200
    assert r.json()["decision_note"] == "Enjoy"
    bal = emp.get("/employees/2/leave-balance").json()
    assert bal["casual_leave_used"] == 2


def test_weekend_only_leave_rejected(emp):
    sat = next_weekday(date.today(), 5)
    r = emp.post("/leaves/", json={"leave_type": "casual", "start_date": str(sat), "end_date": str(sat + timedelta(days=1)), "reason": "Weekend only request"})
    assert r.status_code == 400


def test_leave_over_balance_rejected_at_apply(emp):
    mon = next_weekday(date.today(), 0)
    r = emp.post("/leaves/", json={"leave_type": "sick", "start_date": str(mon), "end_date": str(mon + timedelta(days=20)), "reason": "Long recovery period"})
    assert r.status_code == 400


def test_approve_without_body_still_works(emp, hr):
    mon = next_weekday(date.today(), 0)
    leave = emp.post("/leaves/", json={"leave_type": "casual", "start_date": str(mon), "end_date": str(mon), "reason": "Doctor appointment"}).json()
    assert hr.post(f"/leaves/{leave['id']}/approve").status_code == 200


def test_cannot_punch_in_on_approved_leave(emp, hr):
    # Today may be a weekend, so create the approved leave directly.
    from app.core.database import SessionLocal
    from app.models.models import Leave, LeaveStatus, LeaveType
    db = SessionLocal()
    db.add(Leave(employee_id=2, leave_type=LeaveType.personal, start_date=date.today(), end_date=date.today(), reason="Personal errand", status=LeaveStatus.approved))
    db.commit()
    db.close()
    assert emp.post("/attendance/punch-in").status_code == 409


# ---------------- auth / security ----------------

def test_account_locks_after_failed_logins():
    c = TestClient(app)
    for _ in range(5):
        assert c.post("/auth/login", data={"username": "emp@x.com", "password": "wrong-pass1"}).status_code == 401
    r = c.post("/auth/login", data={"username": "emp@x.com", "password": "Passw0rd!"})
    assert r.status_code == 429


def test_login_is_case_insensitive():
    login("EMP@X.com")


def test_cross_site_post_blocked(emp):
    r = emp.post("/attendance/punch-in", headers={"Origin": "https://evil.example"})
    assert r.status_code == 403
    r = emp.post("/attendance/punch-in", headers={"Origin": "http://localhost:5173"})
    assert r.status_code == 201


def test_security_headers(emp):
    r = emp.get("/attendance/today")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["cache-control"] == "no-store"


def test_logout_all_revokes_sessions(emp):
    second = login("emp@x.com")
    assert emp.post("/auth/logout-all").status_code == 200
    assert second.get("/employees/me").status_code == 401


def test_weak_password_rejected(emp):
    r = emp.put("/employees/2", json={"password": "password", "current_password": "Passw0rd!"})
    assert r.status_code == 400
    r = emp.put("/employees/2", json={"password": "a1" * 40, "current_password": "Passw0rd!"})
    assert r.status_code == 400


def test_hr_cannot_deactivate_self(hr):
    assert hr.put("/employees/1", json={"is_active": False}).status_code == 400


def test_deactivation_kills_session(hr, emp):
    assert hr.put("/employees/2", json={"is_active": False}).status_code == 200
    assert emp.get("/employees/me").status_code in (401, 403)


def test_employee_cannot_self_activate_or_escalate(emp):
    assert emp.put("/employees/2", json={"is_superuser": True}).status_code in (200, 403)
    assert emp.get("/employees/me").json()["is_superuser"] is False
    assert emp.put("/employees/2", json={"is_active": True}).status_code == 403


def test_audit_log_records_actions(hr, emp):
    emp.post("/attendance/punch-in")
    assert emp.get("/audit-logs/").status_code == 403
    actions = {i["action"] for i in hr.get("/audit-logs/").json()["items"]}
    assert {"login", "punch_in"} <= actions


def test_dashboards(hr, emp):
    assert emp.get("/dashboard/").status_code == 403
    me = emp.get("/dashboard/me").json()
    assert len(me["monthly"]) == 12
    stats = hr.get("/dashboard/").json()
    assert stats["active_employees"] == 3


def test_xff_spoofing_ignored_from_untrusted_peer():
    from starlette.requests import Request
    from app.core.limiter import get_real_client_ip
    scope = {"type": "http", "client": ("8.8.8.8", 1), "headers": [(b"x-forwarded-for", b"1.2.3.4")]}
    assert get_real_client_ip(Request(scope)) == "8.8.8.8"
    scope["client"] = ("172.18.0.5", 1)
    assert get_real_client_ip(Request(scope)) == "1.2.3.4"
