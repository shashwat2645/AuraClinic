from datetime import datetime
from typing import Dict, Any, Optional
from sqlalchemy import ForeignKey, Text, JSON, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


class AIVisitSummary(Base):
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    appointment_id: Mapped[int] = mapped_column(
        ForeignKey("appointments.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    
    # Textual narrative from pre-visit AI
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    chief_complaint: Mapped[str] = mapped_column(Text, nullable=False)
    urgency: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Store complete JSON response for granular access
    possible_causes: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    suggested_questions: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), nullable=False)

    # Relationships
    appointment: Mapped["Appointment"] = relationship("Appointment", back_populates="ai_visit_summary")


class AIPostVisitSummary(Base):
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    appointment_id: Mapped[int] = mapped_column(
        ForeignKey("appointments.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    
    # Synthesized notes from doctor's entry
    patient_friendly_summary: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Granular structures
    medication_schedule: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    precautions: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    follow_up_advice: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), nullable=False)

    # Relationships
    appointment: Mapped["Appointment"] = relationship("Appointment", back_populates="ai_post_visit_summary")
