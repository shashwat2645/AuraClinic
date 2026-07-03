from datetime import datetime
from typing import List, Optional, Dict, Any
from sqlalchemy import ForeignKey, String, Integer, JSON, Boolean, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


class Doctor(Base):
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False)
    
    specialization: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    
    # JSON structure storing working hours: {"monday": {"start": "09:00", "end": "17:00"}, ...}
    working_hours: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    
    # Slot duration in minutes, typical default is 30 minutes
    slot_duration: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="doctor_profile")
    leaves: Mapped[List["DoctorLeave"]] = relationship("DoctorLeave", back_populates="doctor", cascade="all, delete-orphan")
    appointments: Mapped[List["Appointment"]] = relationship("Appointment", back_populates="doctor", cascade="all, delete-orphan")
