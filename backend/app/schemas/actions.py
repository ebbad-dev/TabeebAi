from typing import Optional, Literal
from pydantic import BaseModel
from app.schemas.appointment import AppointmentOut, DoctorBrief


class ProposedChange(BaseModel):
    doctor: DoctorBrief
    start_at: str
    end_at: str


class PendingActionOut(BaseModel):
    id: str
    type: Literal["BOOK", "RESCHEDULE", "CANCEL"]
    proposed: ProposedChange
    expires_at: str


class ConfirmActionResponse(BaseModel):
    status: str
    appointment: Optional[AppointmentOut] = None
    alternatives: list[str] = []


class CancelActionResponse(BaseModel):
    status: str
