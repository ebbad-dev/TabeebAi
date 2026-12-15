from pydantic import BaseModel


class DoctorOut(BaseModel):
    id: str
    name: str
    specialty: str
    working_days: list[str]
    hours_start: str
    hours_end: str


class AvailabilityResponse(BaseModel):
    doctor_id: str
    date: str
    available_slots: list[str]
