# Import all models for Alembic autodiscover
from app.db.base_class import Base # noqa
from app.models.user import User # noqa
from app.models.doctor import Doctor # noqa
from app.models.patient import Patient # noqa
from app.models.appointment import Appointment # noqa
from app.models.symptom import Symptom # noqa
from app.models.leave import DoctorLeave # noqa
from app.models.prescription import Prescription, Medication # noqa
from app.models.reminder import MedicationReminder # noqa
from app.models.notification import Notification # noqa
from app.models.email_log import EmailLog # noqa
from app.models.calendar_event import CalendarEvent # noqa
from app.models.ai_summary import AIVisitSummary, AIPostVisitSummary # noqa
from app.models.token import RefreshToken # noqa
from app.models.audit_log import AuditLog # noqa
