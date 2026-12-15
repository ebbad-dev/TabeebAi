import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class PendingAction(Base):
    __tablename__ = "pending_actions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"), index=True)
    appointment_id: Mapped[str | None] = mapped_column(String, ForeignKey("appointments.id"), nullable=True)
    action_type: Mapped[str] = mapped_column(String)  # BOOK | RESCHEDULE | CANCEL
    status: Mapped[str] = mapped_column(String, default="PENDING")  # PENDING|CONFIRMED|CANCELLED|EXPIRED
    proposed_payload: Mapped[dict] = mapped_column(JSON)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
