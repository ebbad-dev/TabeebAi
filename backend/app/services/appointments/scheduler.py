"""The single, canonical scheduling engine for Tabib AI.

Owned by Ebbad. This module is the only place that calculates doctor availability,
validates requested slots, and resolves relative date phrases. The AI/chat service
(owned by Laiba) must call these functions rather than re-implementing any of this logic.
"""
import re
from datetime import datetime, date, time, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.models import Doctor, Appointment
from app.core.config import settings

WEEKDAY_NAMES = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
SLOT_MINUTES = 30
WEEKDAY_ALIASES = {name: i for i, name in enumerate(WEEKDAY_NAMES)}


def clinic_now() -> datetime:
    return settings.clinic_now_dt


def parse_hhmm(value: str) -> time:
    h, m = value.split(":")
    return time(int(h), int(m))


def working_day_set(doctor: Doctor) -> set[int]:
    return {int(x) for x in doctor.working_days.split(",") if x != ""}


def working_days_list(doctor: Doctor) -> list[str]:
    return [WEEKDAY_NAMES[i] for i in sorted(working_day_set(doctor))]


def is_working_day(doctor: Doctor, d: date) -> bool:
    return d.weekday() in working_day_set(doctor)


def list_doctors(db: Session) -> list[Doctor]:
    return list(db.execute(select(Doctor).where(Doctor.is_active == True)).scalars().all())  # noqa: E712


def get_doctor(db: Session, doctor_id: str) -> Doctor | None:
    return db.get(Doctor, doctor_id)


def generate_day_slots(doctor: Doctor, d: date) -> list[datetime]:
    """All valid 30-minute slot starts for a doctor on a given date, ignoring bookings."""
    if not is_working_day(doctor, d):
        return []
    opening = parse_hhmm(doctor.hours_start)
    closing = parse_hhmm(doctor.hours_end)
    tz = settings.clinic_tz
    cur = datetime.combine(d, opening, tzinfo=tz)
    end = datetime.combine(d, closing, tzinfo=tz)
    slots = []
    while cur + timedelta(minutes=SLOT_MINUTES) <= end:
        slots.append(cur)
        cur += timedelta(minutes=SLOT_MINUTES)
    return slots


def is_slot_in_past(dt: datetime) -> bool:
    return dt < clinic_now()


def get_booked_starts(db: Session, doctor_id: str, d: date) -> set[datetime]:
    tz = settings.clinic_tz
    day_start = datetime.combine(d, time.min, tzinfo=tz)
    day_end = day_start + timedelta(days=1)
    rows = db.execute(
        select(Appointment.start_at).where(
            Appointment.doctor_id == doctor_id,
            Appointment.status == "BOOKED",
            Appointment.start_at >= day_start,
            Appointment.start_at < day_end,
        )
    ).scalars().all()
    return set(rows)


def get_available_slots(db: Session, doctor: Doctor, d: date) -> list[datetime]:
    all_slots = generate_day_slots(doctor, d)
    booked = get_booked_starts(db, doctor.id, d)
    return [s for s in all_slots if s not in booked and not is_slot_in_past(s)]


def is_requested_slot_valid(doctor: Doctor, dt: datetime) -> tuple[bool, str]:
    if is_slot_in_past(dt):
        return False, "That time is in the past relative to the clinic's current date."
    if not is_working_day(doctor, dt.date()):
        return False, f"{doctor.name} does not work on {dt.strftime('%A')}s."
    opening = parse_hhmm(doctor.hours_start)
    closing = parse_hhmm(doctor.hours_end)
    if not (opening <= dt.time() < closing):
        return False, f"{doctor.name} is only available between {doctor.hours_start} and {doctor.hours_end}."
    if dt.minute not in (0, 30):
        return False, "Appointments must start on the hour or half hour."
    last_start = datetime.combine(dt.date(), closing, tzinfo=settings.clinic_tz) - timedelta(minutes=SLOT_MINUTES)
    if dt > last_start:
        return False, f"The last bookable slot is {last_start.strftime('%H:%M')}."
    return True, ""


def is_slot_free(db: Session, doctor_id: str, dt: datetime, exclude_appointment_id: str | None = None) -> bool:
    query = select(Appointment.id).where(
        Appointment.doctor_id == doctor_id,
        Appointment.status == "BOOKED",
        Appointment.start_at == dt,
    )
    if exclude_appointment_id:
        query = query.where(Appointment.id != exclude_appointment_id)
    return db.execute(query).first() is None


def get_nearest_available_slots(
    db: Session, doctor: Doctor, from_dt: datetime, limit: int = 3, horizon_days: int = 21
) -> list[datetime]:
    results: list[datetime] = []
    d = from_dt.date()
    for _ in range(horizon_days):
        for slot in get_available_slots(db, doctor, d):
            if slot >= from_dt:
                results.append(slot)
                if len(results) >= limit:
                    return results
        d += timedelta(days=1)
    return results


def next_working_day(doctor: Doctor, from_date: date, horizon_days: int = 14) -> date | None:
    d = from_date
    for _ in range(horizon_days):
        d += timedelta(days=1)
        if is_working_day(doctor, d):
            return d
    return None


def end_at(dt: datetime) -> datetime:
    return dt + timedelta(minutes=SLOT_MINUTES)


def format_full_datetime(dt: datetime) -> str:
    """e.g. 'Friday, 18 December 2026 at 11:00' - portable across platforms (no %-d)."""
    return f"{dt.strftime('%A')}, {dt.day} {dt.strftime('%B %Y')} at {dt.strftime('%H:%M')}"


def resolve_date_phrase(phrase: str) -> date | None:
    """Deterministically resolve a normalized date phrase against CLINIC_NOW.
    Accepts: today, tomorrow, kal, day_after_tomorrow/parson, this_<weekday>,
    next_<weekday>, a bare weekday name, or an ISO date (YYYY-MM-DD)."""
    if not phrase:
        return None
    p = phrase.strip().lower().replace(" ", "_")
    today = clinic_now().date()

    if p in ("today", "aaj"):
        return today
    if p in ("tomorrow", "kal"):
        return today + timedelta(days=1)
    if p in ("day_after_tomorrow", "parson", "parso"):
        return today + timedelta(days=2)

    m = re.match(r"^(?:iso_)?(\d{4}-\d{2}-\d{2})$", p)
    if m:
        try:
            return date.fromisoformat(m.group(1))
        except ValueError:
            return None

    is_next = p.startswith("next_")
    is_this = p.startswith("this_")
    weekday_token = p[5:] if (is_next or is_this) else p

    if weekday_token in WEEKDAY_ALIASES:
        target = WEEKDAY_ALIASES[weekday_token]
        base = today.weekday()
        delta = (target - base) % 7
        if is_next and delta == 0:
            delta = 7
        return today + timedelta(days=delta)

    return None
