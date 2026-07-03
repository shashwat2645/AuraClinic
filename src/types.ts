export interface User {
  id: number;
  email: string;
  role: "admin" | "doctor" | "patient";
  firstName: string;
  lastName: string;
  phone?: string;
  profileId?: number | null;
}

export interface Doctor {
  id: number;
  userId: number;
  specialization: string;
  workingHours: any;
  slotDuration: number;
  isActive: boolean;
  user?: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
}

export interface Patient {
  id: number;
  userId: number;
  dateOfBirth: string;
  gender: string;
  bloodGroup?: string;
  emergencyContact?: string;
  user?: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
}

export interface Appointment {
  id: number;
  patientId: number;
  doctorId: number;
  startTime: string;
  endTime: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  createdAt: string;
  updatedAt: string;
  patient?: Patient;
  doctor?: Doctor;
  symptom?: Symptom;
  prescription?: Prescription;
  calendarEvent?: any;
  aiVisitSummary?: AIVisitSummary;
  aiPostVisitSummary?: AIPostVisitSummary;
}

export interface Symptom {
  id: number;
  appointmentId: number;
  rawSymptomsText: string;
  urgencyLevel?: "low" | "medium" | "high" | "emergency";
  chiefComplaint?: string;
  possibleCauses?: string[] | any;
  suggestedQuestions?: string[] | any;
  aiStatus: "ai_pending" | "ai_completed" | "ai_failed";
  aiErrorMessage?: string;
}

export interface Prescription {
  id: number;
  appointmentId: number;
  clinicalNotes: string;
  medications?: Medication[];
}

export interface Medication {
  id: number;
  prescriptionId: number;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
  startDate: string;
  endDate: string;
}

export interface AIVisitSummary {
  id: number;
  appointmentId: number;
  summary: string;
  chiefComplaint: string;
  urgency: string;
  possibleCauses: string[] | any;
  suggestedQuestions: string[] | any;
}

export interface AIPostVisitSummary {
  id: number;
  appointmentId: number;
  patientFriendlySummary: string;
  medicationSchedule: any;
  precautions: string[] | any;
  followUpAdvice: string;
}

export interface AuditLog {
  id: number;
  userId: number | null;
  action: string;
  details: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  user?: {
    firstName: string;
    lastName: string;
    email: string;
  };
}
