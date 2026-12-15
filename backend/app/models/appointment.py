import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class Appointment(Base):
    __tablename__ = "appointments"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"), index=True)
    doctor_id: Mapped[str] = mapped_column(String, ForeignKey("doctors.id"), index=True)
    start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String, default="BOOKED")  # BOOKED | CANCELLED | COMPLETED
    reason: Mapped[str] = mapped_column(String, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow
    )

    patient: Mapped["User"] = relationship(foreign_keys=[patient_id])  # noqa: F821
    doctor: Mapped["Doctor"] = relationship(foreign_keys=[doctor_id])  # noqa: F821

    __table_args__ = (
        Index(
            "unique_active_doctor_slot",
            "doctor_id",
            "start_at",
            unique=True,
            postgresql_where=(status == "BOOKED"),
        ),
    )
