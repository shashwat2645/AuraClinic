import enum
from datetime import datetime
from typing import Optional, List
from sqlalchemy import ForeignKey, DateTime, Enum, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


class AppointmentStatus(str, enum.Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class Appointment(Base):
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id", ondelete="CASCADE"), index=True, nullable=False)
    doctor_id: Mapped[int] = mapped_column(ForeignKey("doctors.id", ondelete="CASCADE"), index=True, nullable=False)
    
    start_time: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    end_time: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    
    status: Mapped[AppointmentStatus] = mapped_column(
        Enum(AppointmentStatus), nullable=False, default=AppointmentStatus.PENDING, index=True
    )

    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    patient: Mapped["Patient"] = relationship("Patient", back_populates="appointments")
    doctor: Mapped["Doctor"] = relationship("Doctor", back_populates="appointments")
    
    symptom: Mapped[Optional["Symptom"]] = relationship(
        "Symptom", back_populates="appointment", uselist=False, cascade="all, delete-orphan"
    )
    prescription: Mapped[Optional["Prescription"]] = relationship(
        "Prescription", back_populates="appointment", uselist=False, cascade="all, delete-orphan"
    )
    calendar_event: Mapped[Optional["CalendarEvent"]] = relationship(
        "CalendarEvent", back_populates="appointment", uselist=False, cascade="all, delete-orphan"
    )
    ai_visit_summary: Mapped[Optional["AIVisitSummary"]] = relationship(
        "AIVisitSummary", back_populates="appointment", uselist=False, cascade="all, delete-orphan"
    )
    ai_post_visit_summary: Mapped[Optional["AIPostVisitSummary"]] = relationship(
        "AIPostVisitSummary", back_populates="appointment", uselist=False, cascade="all, delete-orphan"
    )

    # Compound Indexes for rapid lookup & scheduling conflicts prevention
    __table_args__ = (
        Index("idx_doctor_appointment_time", "doctor_id", "start_time", "end_time"),
        Index("idx_patient_appointment_time", "patient_id", "start_time"),
    )
