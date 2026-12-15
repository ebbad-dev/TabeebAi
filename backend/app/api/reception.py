from datetime import datetime, time as time_cls, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, Appointment, ChangeLog, Doctor
from app.core.dependencies import require_reception
from app.core.config import settings
from app.services.appointments import scheduler
from app.services.seed_service import reset_demo_data
from app.schemas.appointment import ReceptionAppointmentOut, ChangeLogOut, DoctorBrief, PatientBrief
from app.schemas.reception import ResetResponse

router = APIRouter(prefix="/api/reception", tags=["reception"])


@router.get("/appointments", response_model=list[ReceptionAppointmentOut])
def reception_appointments(
    doctor_id: str | None = None,
    date: str | None = None,
    status: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_reception),
):
    query = select(Appointment)
    if doctor_id:
        query = query.where(Appointment.doctor_id == doctor_id)
    if status:
        query = query.where(Appointment.status == status)
    if date:
        d = datetime.fromisoformat(date).date() if "T" in date else datetime.strptime(date, "%Y-%m-%d").date()
        start = datetime.combine(d, time_cls.min, tzinfo=settings.clinic_tz)
        query = query.where(Appointment.start_at >= start, Appointment.start_at < start + timedelta(days=1))
    query = query.order_by(Appointment.start_at)
    appts = db.execute(query).scalars().all()
    return [
        ReceptionAppointmentOut(
            id=a.id,
            patient=PatientBrief(id=a.patient.id, name=a.patient.name, email=a.patient.email),
            doctor=DoctorBrief(id=a.doctor.id, name=a.doctor.name, specialty=a.doctor.specialty),
            start_at=a.start_at.isoformat(),
            end_at=scheduler.end_at(a.start_at).isoformat(),
            status=a.status,
        )
        for a in appts
    ]


@router.get("/history", response_model=list[ChangeLogOut])
def reception_history(db: Session = Depends(get_db), _: User = Depends(require_reception)):
    logs = db.execute(select(ChangeLog).order_by(ChangeLog.created_at.desc())).scalars().all()
    out = []
    for log in logs:
        appt = db.get(Appointment, log.appointment_id)
        patient = db.get(User, log.patient_id)
        doctor = db.get(Doctor, appt.doctor_id) if appt else None
        out.append(ChangeLogOut(
            id=log.id,
            appointment_id=log.appointment_id,
            patient=PatientBrief(id=patient.id, name=patient.name, email=patient.email) if patient else PatientBrief(id="", name="Unknown"),
            doctor=DoctorBrief(id=doctor.id, name=doctor.name, specialty=doctor.specialty) if doctor else DoctorBrief(id="", name="Unknown", specialty=""),
            action=log.action,
            old_start_at=log.old_start.isoformat() if log.old_start else None,
            new_start_at=log.new_start.isoformat() if log.new_start else None,
            actor_id=log.actor_id,
            created_at=log.created_at.isoformat(),
        ))
    return out


@router.post("/reset", response_model=ResetResponse)
def reception_reset(db: Session = Depends(get_db), _: User = Depends(require_reception)):
    count = reset_demo_data(db)
    return ResetResponse(message="Demo data reset successfully", appointments_restored=count)
