"""Pending-action confirmation lifecycle: confirm / reject / expire.

Owned by Ebbad. Backs POST /api/actions/{id}/confirm and /cancel directly. Every
mutation is revalidated against the database inside a transaction immediately before
it commits, so a slot taken by someone else between proposal and confirmation is
always caught here rather than overwritten.
"""
from datetime import datetime, timezone
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Appointment, Doctor, PendingAction, ChangeLog, User
from app.services.appointments import scheduler
from app.services.appointments.appointment_service import now_utc, _alternatives


def _get_owned_pending(db: Session, user: User, action_id: str) -> PendingAction:
    pa = db.get(PendingAction, action_id)
    if pa is None:
        raise HTTPException(status_code=404, detail="Pending action not found")
    if pa.patient_id != user.id:
        raise HTTPException(status_code=403, detail="You do not own this pending action")
    if pa.status == "EXPIRED" or (pa.expires_at and pa.expires_at.replace(tzinfo=timezone.utc) < now_utc() if pa.expires_at.tzinfo is None else pa.expires_at < now_utc()):
        if pa.status == "PENDING":
            pa.status = "EXPIRED"
            db.commit()
        raise HTTPException(status_code=410, detail="This action has expired")
    if pa.status != "PENDING":
        raise HTTPException(status_code=422, detail=f"This action was already {pa.status.lower()}")
    return pa


def confirm_pending_action(db: Session, user: User, action_id: str) -> dict:
    pa = _get_owned_pending(db, user, action_id)
    payload = pa.proposed_payload

    try:
        if pa.action_type == "BOOK":
            dt = datetime.fromisoformat(payload["new_start"])
            doctor = db.get(Doctor, payload["doctor_id"])
            if not scheduler.is_slot_free(db, payload["doctor_id"], dt):
                pa.status = "EXPIRED"
                db.commit()
                raise HTTPException(status_code=409, detail={
                    "message": "That slot was just taken.",
                    "alternatives": _alternatives(db, doctor, dt),
                })
            appt = Appointment(patient_id=user.id, doctor_id=payload["doctor_id"], start_at=dt, status="BOOKED")
            db.add(appt)
            db.flush()
            db.add(ChangeLog(appointment_id=appt.id, patient_id=user.id, action="BOOK", old_start=None, new_start=dt, actor_id=user.id))
            pa.status = "CONFIRMED"
            pa.confirmed_at = now_utc()
            db.commit()
            db.refresh(appt)
            return {"status": "CONFIRMED", "appointment": appt}

        if pa.action_type == "RESCHEDULE":
            appt = db.get(Appointment, payload["appointment_id"])
            if appt is None or appt.patient_id != user.id:
                raise HTTPException(status_code=404, detail="That appointment no longer exists")
            new_dt = datetime.fromisoformat(payload["new_start"])
            doctor = db.get(Doctor, appt.doctor_id)
            if not scheduler.is_slot_free(db, appt.doctor_id, new_dt, exclude_appointment_id=appt.id):
                pa.status = "EXPIRED"
                db.commit()
                raise HTTPException(status_code=409, detail={
                    "message": "That slot was just taken.",
                    "alternatives": _alternatives(db, doctor, new_dt),
                })
            old_dt = appt.start_at
            appt.start_at = new_dt
            db.add(ChangeLog(appointment_id=appt.id, patient_id=user.id, action="RESCHEDULE", old_start=old_dt, new_start=new_dt, actor_id=user.id))
            pa.status = "CONFIRMED"
            pa.confirmed_at = now_utc()
            db.commit()
            db.refresh(appt)
            return {"status": "CONFIRMED", "appointment": appt}

        if pa.action_type == "CANCEL":
            appt = db.get(Appointment, payload["appointment_id"])
            if appt is None or appt.patient_id != user.id or appt.status != "BOOKED":
                raise HTTPException(status_code=404, detail="That appointment is no longer active")
            old_dt = appt.start_at
            appt.status = "CANCELLED"
            db.add(ChangeLog(appointment_id=appt.id, patient_id=user.id, action="CANCEL", old_start=old_dt, new_start=None, actor_id=user.id))
            pa.status = "CONFIRMED"
            pa.confirmed_at = now_utc()
            db.commit()
            return {"status": "CONFIRMED", "appointment": None}

    except IntegrityError:
        db.rollback()
        pa.status = "EXPIRED"
        db.commit()
        raise HTTPException(status_code=409, detail={"message": "That slot was just taken by someone else.", "alternatives": []})

    raise HTTPException(status_code=400, detail="Unknown pending action type")


def reject_pending_action(db: Session, user: User, action_id: str) -> dict:
    pa = _get_owned_pending(db, user, action_id)
    pa.status = "CANCELLED"
    db.commit()
    return {"status": "CANCELLED"}
