from typing import Optional
from pydantic import BaseModel


class DoctorBrief(BaseModel):
    id: str
    name: str
    specialty: str


class PatientBrief(BaseModel):
    id: str
    name: str
    email: Optional[str] = None


class AppointmentOut(BaseModel):
    id: str
    doctor: DoctorBrief
    start_at: str
    end_at: str
    status: str


class ReceptionAppointmentOut(BaseModel):
    id: str
    patient: PatientBrief
    doctor: DoctorBrief
    start_at: str
    end_at: str
    status: str


class ChangeLogOut(BaseModel):
    id: str
    appointment_id: str
    patient: PatientBrief
    doctor: DoctorBrief
    action: str
    old_start_at: Optional[str] = None
    new_start_at: Optional[str] = None
    actor_id: str
    created_at: str
