from pydantic import BaseModel


class LabelValue(BaseModel):
    label: str
    value: int


class DashboardStats(BaseModel):
    total_employees: int
    leaves_pending: int
    leaves_approved: int
    leaves_rejected: int
    active_employees: int = 0
    present_today: int = 0
    on_leave_today: int = 0
    monthly: list[LabelValue] = []
    by_type: list[LabelValue] = []
    by_department: list[LabelValue] = []


class MyDashboardStats(BaseModel):
    leaves_pending: int
    leaves_approved: int
    leaves_rejected: int
    days_taken_this_year: int
    monthly: list[LabelValue]
    by_type: list[LabelValue]
