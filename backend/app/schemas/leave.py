from datetime import datetime, date
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.models import LeaveStatus, LeaveType


class LeaveBase(BaseModel):
    leave_type: LeaveType
    start_date: date
    end_date: date
    reason: str = Field(min_length=10, max_length=500)

    @field_validator("end_date")
    @classmethod
    def end_date_after_start(cls, v, info):
        start = info.data.get("start_date")
        if start and v < start:
            raise ValueError("end_date must be on or after start_date")
        return v


class LeaveCreate(LeaveBase):
    @field_validator("start_date")
    @classmethod
    def start_date_not_in_past(cls, v):
        if v < date.today():
            raise ValueError("start_date cannot be in the past")
        return v


class LeaveUpdate(BaseModel):
    status: LeaveStatus


class LeaveDecision(BaseModel):
    note: str | None = Field(default=None, max_length=255)


class LeaveResponse(LeaveBase):
    id: int
    employee_id: int
    status: LeaveStatus
    approver_id: int | None = None
    days: int | None = None
    decision_note: str | None = None
    decided_at: datetime | None = None
    created_at: datetime
    employee_name: str | None = None

    model_config = ConfigDict(from_attributes=True)
