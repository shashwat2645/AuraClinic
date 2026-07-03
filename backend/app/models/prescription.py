from datetime import date, datetime
from typing import List, Optional
from sqlalchemy import ForeignKey, String, Text, Date, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


class Prescription(Base):
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    appointment_id: Mapped[int] = mapped_column(
        ForeignKey("appointments.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    
    clinical_notes: Mapped[str] = mapped_column(Text, nullable=False)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    appointment: Mapped["Appointment"] = relationship("Appointment", back_populates="prescription")
    medications: Mapped[List["Medication"]] = relationship(
        "Medication", back_populates="prescription", cascade="all, delete-orphan"
    )


class Medication(Base):
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    prescription_id: Mapped[int] = mapped_column(
        ForeignKey("prescriptions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    
    name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    dosage: Mapped[str] = mapped_column(String(100), nullable=False)          # e.g., "500mg" or "1 tablet"
    frequency: Mapped[str] = mapped_column(String(100), nullable=False)       # e.g., "three times a day" or "every 8 hours"
    duration: Mapped[str] = mapped_column(String(100), nullable=False)        # e.g., "7 days" or "1 month"
    instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # e.g., "Take after meals"
    
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    prescription: Mapped["Prescription"] = relationship("Prescription", back_populates="medications")
    reminders: Mapped[List["MedicationReminder"]] = relationship(
        "MedicationReminder", back_populates="medication", cascade="all, delete-orphan"
    )
