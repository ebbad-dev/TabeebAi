"""Booking / rescheduling / cancellation proposal service.

Owned by Ebbad. Laiba's AI/chat service calls these functions to turn an understood
patient intent into a pending action - it must not implement any of this logic itself.
Each function returns a plain dict (not an HTTP response) so it can be called from any
layer (REST router or chat orchestrator) without a FastAPI dependency.
"""
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.models import Appointment, PendingAction
from app.services.appointments import scheduler

PENDING_ACTION_TTL_MINUTES = 10


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def get_patient_appointments(db: Session, patient_id: str) -> list[Appointment]:
    return list(db.execute(
        select(Appointment)
        .where(Appointment.patient_id == patient_id, Appointment.status == "BOOKED")
        .order_by(Appointment.start_at)
    ).scalars().all())


def expire_old_pending(db: Session, patient_id: str) -> None:
    pending = db.execute(
        select(PendingAction).where(PendingAction.patient_id == patient_id, PendingAction.status == "PENDING")
    ).scalars().all()
    for p in pending:
        p.status = "EXPIRED"
    db.commit()


def get_active_pending(db: Session, patient_id: str) -> PendingAction | None:
    pa = db.execute(
        select(PendingAction)
        .where(PendingAction.patient_id == patient_id, PendingAction.status == "PENDING")
        .order_by(PendingAction.created_at.desc())
    ).scalars().first()
    if pa is None:
        return None
    expires_at = pa.expires_at if pa.expires_at.tzinfo else pa.expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now_utc():
        pa.status = "EXPIRED"
        db.commit()
        return None
    return pa


def _create_pending(db: Session, patient_id: str, appointment_id: str | None, action_type: str, payload: dict) -> PendingAction:
    expire_old_pending(db, patient_id)
    pa = PendingAction(
        patient_id=patient_id,
        appointment_id=appointment_id,
        action_type=action_type,
        status="PENDING",
        proposed_payload=payload,
        expires_at=now_utc() + timedelta(minutes=PENDING_ACTION_TTL_MINUTES),
    )
    db.add(pa)
    db.commit()
    db.refresh(pa)
    return pa


def _alternatives(db: Session, doctor, from_dt: datetime) -> list[str]:
    return [s.isoformat() for s in scheduler.get_nearest_available_slots(db, doctor, from_dt)]


def propose_booking(db: Session, patient_id: str, doctor_id: str, start_at: datetime) -> dict:
    doctor = scheduler.get_doctor(db, doctor_id)
    if doctor is None:
        return {"ok": False, "reason": "Doctor not found.", "alternatives": []}

    valid, reason = scheduler.is_requested_slot_valid(doctor, start_at)
    if not valid:
        return {"ok": False, "reason": reason, "alternatives": _alternatives(db, doctor, start_at)}

    if not scheduler.is_slot_free(db, doctor.id, start_at):
        reason = f"{doctor.name} is already booked at {scheduler.format_full_datetime(start_at)}."
        return {"ok": False, "reason": reason, "alternatives": _alternatives(db, doctor, start_at)}

    payload = {"doctor_id": doctor.id, "new_start": start_at.isoformat()}
    pa = _create_pending(db, patient_id, None, "BOOK", payload)
    return {"ok": True, "pending_action": pa, "doctor": doctor, "alternatives": []}


def propose_reschedule(db: Session, patient_id: str, appointment_id: str, new_start_at: datetime) -> dict:
    appt = db.get(Appointment, appointment_id)
    if appt is None or appt.patient_id != patient_id or appt.status != "BOOKED":
        return {"ok": False, "reason": "That appointment could not be found.", "alternatives": []}

    doctor = scheduler.get_doctor(db, appt.doctor_id)
    valid, reason = scheduler.is_requested_slot_valid(doctor, new_start_at)
    if not valid:
        return {"ok": False, "reason": reason, "alternatives": _alternatives(db, doctor, new_start_at)}

    if not scheduler.is_slot_free(db, doctor.id, new_start_at, exclude_appointment_id=appt.id):
        reason = f"{doctor.name} is already booked at {scheduler.format_full_datetime(new_start_at)}."
        return {"ok": False, "reason": reason, "alternatives": _alternatives(db, doctor, new_start_at)}

    payload = {
        "appointment_id": appt.id,
        "doctor_id": doctor.id,
        "old_start": appt.start_at.isoformat(),
        "new_start": new_start_at.isoformat(),
    }
    pa = _create_pending(db, patient_id, appt.id, "RESCHEDULE", payload)
    return {"ok": True, "pending_action": pa, "doctor": doctor, "old_start": appt.start_at, "alternatives": []}


def propose_cancellation(db: Session, patient_id: str, appointment_id: str) -> dict:
    appt = db.get(Appointment, appointment_id)
    if appt is None or appt.patient_id != patient_id or appt.status != "BOOKED":
        return {"ok": False, "reason": "That appointment could not be found.", "alternatives": []}

    doctor = scheduler.get_doctor(db, appt.doctor_id)
    payload = {"appointment_id": appt.id, "doctor_id": appt.doctor_id, "old_start": appt.start_at.isoformat()}
    pa = _create_pending(db, patient_id, appt.id, "CANCEL", payload)
    return {"ok": True, "pending_action": pa, "doctor": doctor, "old_start": appt.start_at, "alternatives": []}
