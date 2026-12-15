"""Idempotent demo seed data: 5 users, 3 doctors, exactly 3 initial appointments.

Owned by Ebbad. Running this twice never creates duplicates. Backs POST /api/reception/reset.
"""
from datetime import datetime
from sqlalchemy import select, delete
from sqlalchemy.orm import Session

from app.models import User, Doctor, Appointment, Conversation, Message, PendingAction, ChangeLog
from app.core.security import hash_password
from app.core.config import settings

DEMO_PASSWORD = "Demo123!"

DOCTORS = [
    {"name": "Dr. Nadia Rehman", "specialty": "General Physician", "working_days": "0,1,2,3,4", "hours_start": "10:00", "hours_end": "13:00"},
    {"name": "Dr. Kashif Mir", "specialty": "Dentist", "working_days": "0,2,4", "hours_start": "15:00", "hours_end": "18:00"},
    {"name": "Dr. Amna Farooq", "specialty": "Paediatrician", "working_days": "1,3", "hours_start": "11:00", "hours_end": "14:00"},
]

USERS = [
    {"name": "Reception Desk", "email": "reception@shifacare.example", "role": "RECEPTION"},
    {"name": "Bilal Hassan", "email": "bilal@shifacare.example", "role": "PATIENT"},
    {"name": "Usama Tariq", "email": "usama@shifacare.example", "role": "PATIENT"},
    {"name": "Rabia Anwar", "email": "rabia@shifacare.example", "role": "PATIENT"},
    {"name": "Hira Siddiqui", "email": "hira@shifacare.example", "role": "PATIENT"},
]

SEED_APPOINTMENTS = [
    # patient_email, doctor_name, (year, month, day, hour, minute)
    ("bilal@shifacare.example", "Dr. Nadia Rehman", (2026, 12, 17, 11, 0)),
    ("usama@shifacare.example", "Dr. Kashif Mir", (2026, 12, 16, 16, 0)),
    ("rabia@shifacare.example", "Dr. Amna Farooq", (2026, 12, 17, 11, 0)),
]


def ensure_base_data(db: Session) -> None:
    """Idempotently ensure doctors and demo users exist. Never duplicates."""
    for d in DOCTORS:
        existing = db.execute(select(Doctor).where(Doctor.name == d["name"])).scalar_one_or_none()
        if existing is None:
            db.add(Doctor(**d))
        else:
            existing.specialty = d["specialty"]
            existing.working_days = d["working_days"]
            existing.hours_start = d["hours_start"]
            existing.hours_end = d["hours_end"]
            existing.is_active = True
    db.commit()

    for u in USERS:
        existing = db.execute(select(User).where(User.email == u["email"])).scalar_one_or_none()
        if existing is None:
            db.add(User(name=u["name"], email=u["email"], role=u["role"], password_hash=hash_password(DEMO_PASSWORD)))
        else:
            existing.name = u["name"]
            existing.role = u["role"]
            existing.password_hash = hash_password(DEMO_PASSWORD)
    db.commit()


def reset_demo_data(db: Session) -> int:
    """Delete all appointments/chats/pending actions/history and restore exact seed state.
    Transactional and repeatable; never duplicates users or doctors. Returns appointments restored."""
    ensure_base_data(db)

    db.execute(delete(Message))
    db.execute(delete(Conversation))
    db.execute(delete(PendingAction))
    db.execute(delete(ChangeLog))
    db.execute(delete(Appointment))
    db.commit()

    doctors_by_name = {d.name: d for d in db.execute(select(Doctor)).scalars().all()}
    users_by_email = {u.email: u for u in db.execute(select(User)).scalars().all()}

    tz = settings.clinic_tz
    count = 0
    for patient_email, doctor_name, (y, mo, da, h, mi) in SEED_APPOINTMENTS:
        patient = users_by_email[patient_email]
        doctor = doctors_by_name[doctor_name]
        start_at = datetime(y, mo, da, h, mi, tzinfo=tz)
        db.add(Appointment(patient_id=patient.id, doctor_id=doctor.id, start_at=start_at, status="BOOKED"))
        count += 1
    db.commit()
    return count


def seed_if_empty(db: Session) -> None:
    ensure_base_data(db)
    existing = db.execute(select(Appointment)).scalars().first()
    if existing is None:
        reset_demo_data(db)
