from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.core.dependencies import require_patient
from app.services.appointments import scheduler
from app.services.appointments.confirmation_service import confirm_pending_action, reject_pending_action
from app.schemas.actions import ConfirmActionResponse, CancelActionResponse
from app.schemas.appointment import AppointmentOut, DoctorBrief

router = APIRouter(prefix="/api/actions", tags=["actions"])


@router.post("/{action_id}/confirm", response_model=ConfirmActionResponse)
def confirm_action(action_id: str, db: Session = Depends(get_db), patient: User = Depends(require_patient)):
    result = confirm_pending_action(db, patient, action_id)
    appt = result.get("appointment")
    appt_out = None
    if appt is not None:
        appt_out = AppointmentOut(
            id=appt.id,
            doctor=DoctorBrief(id=appt.doctor.id, name=appt.doctor.name, specialty=appt.doctor.specialty),
            start_at=appt.start_at.isoformat(),
            end_at=scheduler.end_at(appt.start_at).isoformat(),
            status=appt.status,
        )
    return ConfirmActionResponse(status=result["status"], appointment=appt_out)


@router.post("/{action_id}/cancel", response_model=CancelActionResponse)
def cancel_action(action_id: str, db: Session = Depends(get_db), patient: User = Depends(require_patient)):
    result = reject_pending_action(db, patient, action_id)
    return CancelActionResponse(status=result["status"])
