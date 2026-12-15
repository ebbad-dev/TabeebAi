"""End-to-end tests for the scheduling engine against the real Supabase database.

Owned by Ebbad. Resets demo data before and after so the suite is repeatable and
never leaves behind test pollution in the shared seed state.
"""
from datetime import datetime
import pytest
from sqlalchemy import select

from app.database import SessionLocal
from app.models import User, Doctor, Appointment
from app.services.seed_service import reset_demo_data
from app.services.appointments import scheduler
from app.services.appointments.appointment_service import (
    propose_booking, propose_reschedule, propose_cancellation, get_patient_appointments,
)
from app.services.appointments.confirmation_service import confirm_pending_action, reject_pending_action
from app.core.config import settings


@pytest.fixture()
def db():
    session = SessionLocal()
    reset_demo_data(session)
    yield session
    reset_demo_data(session)
    session.close()


def _user(db, email):
    return db.execute(select(User).where(User.email == email)).scalar_one()


def _doctor(db, name):
    return db.execute(select(Doctor).where(Doctor.name == name)).scalar_one()


def test_seed_is_exact_and_idempotent(db):
    hira = _user(db, "hira@shifacare.example")
    assert get_patient_appointments(db, hira.id) == []

    bilal = _user(db, "bilal@shifacare.example")
    appts = get_patient_appointments(db, bilal.id)
    assert len(appts) == 1
    assert appts[0].start_at == datetime(2026, 12, 17, 11, 0, tzinfo=settings.clinic_tz)

    # Running reset again must not duplicate anything.
    reset_demo_data(db)
    assert len(get_patient_appointments(db, bilal.id)) == 1


def test_booking_requires_confirmation_and_blocks_double_booking(db):
    hira = _user(db, "hira@shifacare.example")
    nadia = _doctor(db, "Dr. Nadia Rehman")
    slot = datetime(2026, 12, 18, 11, 0, tzinfo=settings.clinic_tz)  # Friday, free

    result = propose_booking(db, hira.id, nadia.id, slot)
    assert result["ok"] is True
    pa = result["pending_action"]

    # Nothing changes before confirmation.
    assert get_patient_appointments(db, hira.id) == []

    confirmed = confirm_pending_action(db, hira, pa.id)
    assert confirmed["status"] == "CONFIRMED"
    assert len(get_patient_appointments(db, hira.id)) == 1

    # A second patient requesting the same slot is blocked with alternatives.
    bilal = _user(db, "bilal@shifacare.example")
    conflict = propose_booking(db, bilal.id, nadia.id, slot)
    assert conflict["ok"] is False
    assert len(conflict["alternatives"]) > 0


def test_reschedule_moves_appointment_and_frees_old_slot(db):
    bilal = _user(db, "bilal@shifacare.example")
    appt = get_patient_appointments(db, bilal.id)[0]
    old_start = appt.start_at
    nadia = _doctor(db, "Dr. Nadia Rehman")
    new_slot = datetime(2026, 12, 18, 11, 0, tzinfo=settings.clinic_tz)  # Friday 11:00

    result = propose_reschedule(db, bilal.id, appt.id, new_slot)
    assert result["ok"] is True
    confirm_pending_action(db, bilal, result["pending_action"].id)

    refreshed = db.get(Appointment, appt.id)
    assert refreshed.start_at == new_slot

    # Old slot is free again.
    assert scheduler.is_slot_free(db, nadia.id, old_start) is True


def test_cancellation_frees_the_slot(db):
    usama = _user(db, "usama@shifacare.example")
    appt = get_patient_appointments(db, usama.id)[0]
    result = propose_cancellation(db, usama.id, appt.id)
    confirm_pending_action(db, usama, result["pending_action"].id)
    assert get_patient_appointments(db, usama.id) == []


def test_closed_day_and_non_working_day_are_rejected(db):
    hira = _user(db, "hira@shifacare.example")
    nadia = _doctor(db, "Dr. Nadia Rehman")
    saturday = datetime(2026, 12, 19, 11, 0, tzinfo=settings.clinic_tz)  # clinic closed
    result = propose_booking(db, hira.id, nadia.id, saturday)
    assert result["ok"] is False

    kashif = _doctor(db, "Dr. Kashif Mir")
    tuesday = datetime(2026, 12, 15, 16, 0, tzinfo=settings.clinic_tz)  # dentist doesn't work Tue
    result2 = propose_booking(db, hira.id, kashif.id, tuesday)
    assert result2["ok"] is False


def test_pending_action_ownership_enforced(db):
    hira = _user(db, "hira@shifacare.example")
    bilal = _user(db, "bilal@shifacare.example")
    nadia = _doctor(db, "Dr. Nadia Rehman")
    slot = datetime(2026, 12, 18, 10, 0, tzinfo=settings.clinic_tz)
    result = propose_booking(db, hira.id, nadia.id, slot)

    from fastapi import HTTPException
    with pytest.raises(HTTPException) as exc_info:
        confirm_pending_action(db, bilal, result["pending_action"].id)
    assert exc_info.value.status_code == 403


def test_reject_pending_action_leaves_state_unchanged(db):
    hira = _user(db, "hira@shifacare.example")
    nadia = _doctor(db, "Dr. Nadia Rehman")
    slot = datetime(2026, 12, 18, 10, 0, tzinfo=settings.clinic_tz)
    result = propose_booking(db, hira.id, nadia.id, slot)
    reject_pending_action(db, hira, result["pending_action"].id)
    assert get_patient_appointments(db, hira.id) == []
