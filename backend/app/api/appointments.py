from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, Appointment
from app.core.dependencies import require_patient
from app.services.appointments import scheduler
from app.services.appointments.appointment_service import get_patient_appointments
from app.schemas.appointment import AppointmentOut, DoctorBrief

router = APIRouter(prefix="/api/appointments", tags=["appointments"])


def _appt_out(a: Appointment) -> AppointmentOut:
    return AppointmentOut(
        id=a.id,
        doctor=DoctorBrief(id=a.doctor.id, name=a.doctor.name, specialty=a.doctor.specialty),
        start_at=a.start_at.isoformat(),
        end_at=scheduler.end_at(a.start_at).isoformat(),
        status=a.status,
    )


@router.get("/me", response_model=list[AppointmentOut])
def my_appointments(db: Session = Depends(get_db), patient: User = Depends(require_patient)):
    appts = get_patient_appointments(db, patient.id)
    return [_appt_out(a) for a in appts]
