from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.models import AttendanceStatus


class PunchRequest(BaseModel):
    note: str | None = Field(default=None, max_length=255)


class AttendanceResponse(BaseModel):
    id: int
    user_id: int
    work_date: date
    punch_in_at: datetime
    punch_out_at: datetime | None = None
    status: AttendanceStatus
    worked_minutes: int | None = None
    note: str | None = None
    employee_name: str | None = None
    department: str | None = None
    punch_in_ip: str | None = None

    model_config = ConfigDict(from_attributes=True)


class TodayStatus(BaseModel):
    server_time: datetime
    work_date: date
    timezone: str
    work_start: str
    late_after: str
    is_weekend: bool
    holiday_name: str | None = None
    on_leave: bool
    record: AttendanceResponse | None = None


class MyAttendanceStats(BaseModel):
    month: str
    present_days: int
    late_days: int
    half_days: int
    total_minutes: int
    average_minutes: int
    working_days_so_far: int
    attendance_rate: float


class DayCount(BaseModel):
    date: date
    present: int
    late: int


class AttendanceSummary(BaseModel):
    work_date: date
    active_employees: int
    present: int
    late: int
    on_leave: int
    absent: int
    still_working: int
    is_working_day: bool = True
    trend: list[DayCount]


class AttendancePage(BaseModel):
    items: list[AttendanceResponse]
    total: int
