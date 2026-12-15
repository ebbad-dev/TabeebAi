from datetime import date as date_cls
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.appointments import scheduler
from app.schemas.doctor import DoctorOut, AvailabilityResponse

router = APIRouter(prefix="/api/doctors", tags=["doctors"])


@router.get("", response_model=list[DoctorOut])
def list_doctors(db: Session = Depends(get_db)):
    doctors = scheduler.list_doctors(db)
    return [
        DoctorOut(
            id=d.id, name=d.name, specialty=d.specialty,
            working_days=scheduler.working_days_list(d),
            hours_start=d.hours_start, hours_end=d.hours_end,
        )
        for d in doctors
    ]


@router.get("/{doctor_id}/availability", response_model=AvailabilityResponse)
def availability(doctor_id: str, date: str, db: Session = Depends(get_db)):
    doctor = scheduler.get_doctor(db, doctor_id)
    if doctor is None:
        raise HTTPException(status_code=404, detail="Doctor not found")
    try:
        d = date_cls.fromisoformat(date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format, expected YYYY-MM-DD")
    if not scheduler.is_working_day(doctor, d):
        raise HTTPException(status_code=400, detail=f"{doctor.name} does not work on {d.strftime('%A')}s")
    slots = scheduler.get_available_slots(db, doctor, d)
    return AvailabilityResponse(doctor_id=doctor_id, date=date, available_slots=[s.isoformat() for s in slots])
