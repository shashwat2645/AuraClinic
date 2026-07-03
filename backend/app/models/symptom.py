import enum
from datetime import datetime
from typing import Dict, Any, Optional
from sqlalchemy import ForeignKey, String, Text, Enum, JSON, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


class AIProcessingStatus(str, enum.Enum):
    AI_PENDING = "ai_pending"
    AI_COMPLETED = "ai_completed"
    AI_FAILED = "ai_failed"


class Symptom(Base):
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    appointment_id: Mapped[int] = mapped_column(
        ForeignKey("appointments.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    
    raw_symptoms_text: Mapped[str] = mapped_column(Text, nullable=False)
    
    # AI generated analysis results
    urgency_level: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # e.g., Low, Medium, High, Emergency
    chief_complaint: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # JSON structures
    possible_causes: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    suggested_questions: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    
    ai_status: Mapped[AIProcessingStatus] = mapped_column(
        Enum(AIProcessingStatus), nullable=False, default=AIProcessingStatus.AI_PENDING, index=True
    )
    ai_error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    appointment: Mapped["Appointment"] = relationship("Appointment", back_populates="symptom")
