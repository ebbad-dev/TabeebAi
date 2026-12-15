import uuid
from sqlalchemy import String, Boolean
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class Doctor(Base):
    __tablename__ = "doctors"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String)
    specialty: Mapped[str] = mapped_column(String)
    working_days: Mapped[str] = mapped_column(String)  # comma separated ints, Mon=0..Sun=6
    hours_start: Mapped[str] = mapped_column(String)  # "HH:MM"
    hours_end: Mapped[str] = mapped_column(String)  # "HH:MM"
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
