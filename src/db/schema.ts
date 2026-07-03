import { pgTable, serial, varchar, text, integer, timestamp, date, boolean, jsonb } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// 1. Users Table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  hashedPassword: varchar("hashed_password", { length: 255 }).notNull(),
  role: varchar("role", { length: 50 }).notNull().default("patient"), // "admin" | "doctor" | "patient"
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 2. Doctors Table
export const doctors = pgTable("doctors", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  specialization: varchar("specialization", { length: 150 }).notNull(),
  workingHours: jsonb("working_hours").notNull().default({}), // format: { monday: { start: "09:00", end: "17:00" }, ... }
  slotDuration: integer("slot_duration").notNull().default(30), // minutes
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 3. Patients Table
export const patients = pgTable("patients", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  dateOfBirth: date("date_of_birth").notNull(),
  gender: varchar("gender", { length: 20 }).notNull(),
  bloodGroup: varchar("blood_group", { length: 10 }),
  emergencyContact: varchar("emergency_contact", { length: 100 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 4. Appointments Table
export const appointments = pgTable("appointments", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  doctorId: integer("doctor_id").notNull().references(() => doctors.id, { onDelete: "cascade" }),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  status: varchar("status", { length: 50 }).notNull().default("pending"), // "pending" | "confirmed" | "completed" | "cancelled"
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 5. Symptoms Table
export const symptoms = pgTable("symptoms", {
  id: serial("id").primaryKey(),
  appointmentId: integer("appointment_id").notNull().references(() => appointments.id, { onDelete: "cascade" }).unique(),
  rawSymptomsText: text("raw_symptoms_text").notNull(),
  urgencyLevel: varchar("urgency_level", { length: 50 }), // "low" | "medium" | "high" | "emergency"
  chiefComplaint: varchar("chief_complaint", { length: 255 }),
  possibleCauses: jsonb("possible_causes"), // array or object
  suggestedQuestions: jsonb("suggested_questions"), // array or object
  aiStatus: varchar("ai_status", { length: 50 }).notNull().default("ai_pending"), // "ai_pending" | "ai_completed" | "ai_failed"
  aiErrorMessage: text("ai_error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 6. Doctor Leaves Table
export const doctorLeaves = pgTable("doctor_leaves", {
  id: serial("id").primaryKey(),
  doctorId: integer("doctor_id").notNull().references(() => doctors.id, { onDelete: "cascade" }),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  reason: text("reason").notNull(),
  status: varchar("status", { length: 50 }).notNull().default("pending"), // "pending" | "approved" | "rejected"
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 7. Prescriptions Table
export const prescriptions = pgTable("prescriptions", {
  id: serial("id").primaryKey(),
  appointmentId: integer("appointment_id").notNull().references(() => appointments.id, { onDelete: "cascade" }).unique(),
  clinicalNotes: text("clinical_notes").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 8. Medications Table
export const medications = pgTable("medications", {
  id: serial("id").primaryKey(),
  prescriptionId: integer("prescription_id").notNull().references(() => prescriptions.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 200 }).notNull(),
  dosage: varchar("dosage", { length: 100 }).notNull(),
  frequency: varchar("frequency", { length: 100 }).notNull(),
  duration: varchar("duration", { length: 100 }).notNull(),
  instructions: text("instructions"),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 9. Medication Reminders Table
export const medicationReminders = pgTable("medication_reminders", {
  id: serial("id").primaryKey(),
  medicationId: integer("medication_id").notNull().references(() => medications.id, { onDelete: "cascade" }),
  scheduleTime: timestamp("schedule_time").notNull(),
  isSent: boolean("is_sent").notNull().default(false),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 10. Notifications Table
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 200 }).notNull(),
  message: text("message").notNull(),
  type: varchar("type", { length: 50 }).notNull().default("system"), // "system" | "email" | "sms"
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 11. Email Logs Table
export const emailLogs = pgTable("email_logs", {
  id: serial("id").primaryKey(),
  recipient: varchar("recipient", { length: 255 }).notNull(),
  subject: varchar("subject", { length: 255 }).notNull(),
  body: text("body").notNull(),
  status: varchar("status", { length: 50 }).notNull().default("pending"), // "pending" | "sent" | "failed"
  errorMessage: text("error_message"),
  retryCount: integer("retry_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 12. Calendar Events Table
export const calendarEvents = pgTable("calendar_events", {
  id: serial("id").primaryKey(),
  appointmentId: integer("appointment_id").notNull().references(() => appointments.id, { onDelete: "cascade" }).unique(),
  googleEventId: varchar("google_event_id", { length: 255 }).notNull().unique(),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// 13. AI Visit Summary Table
export const aiVisitSummaries = pgTable("ai_visit_summaries", {
  id: serial("id").primaryKey(),
  appointmentId: integer("appointment_id").notNull().references(() => appointments.id, { onDelete: "cascade" }).unique(),
  summary: text("summary").notNull(),
  chiefComplaint: text("chief_complaint").notNull(),
  urgency: varchar("urgency", { length: 50 }).notNull(),
  possibleCauses: jsonb("possible_causes").notNull().default({}),
  suggestedQuestions: jsonb("suggested_questions").notNull().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// 14. AI Post-Visit Summary Table
export const aiPostVisitSummaries = pgTable("ai_post_visit_summaries", {
  id: serial("id").primaryKey(),
  appointmentId: integer("appointment_id").notNull().references(() => appointments.id, { onDelete: "cascade" }).unique(),
  patientFriendlySummary: text("patient_friendly_summary").notNull(),
  medicationSchedule: jsonb("medication_schedule").notNull().default({}),
  precautions: jsonb("precautions").notNull().default({}),
  followUpAdvice: jsonb("follow_up_advice").notNull().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// 15. Refresh Tokens Table
export const refreshTokens = pgTable("refresh_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: varchar("token", { length: 512 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  isRevoked: boolean("is_revoked").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// 16. Audit Logs Table
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 100 }).notNull(),
  details: text("details"),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: varchar("user_agent", { length: 255 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// 17. Slot Holds Table (Double Booking / Temp Hold Protection)
export const slotHolds = pgTable("slot_holds", {
  id: serial("id").primaryKey(),
  doctorId: integer("doctor_id").notNull().references(() => doctors.id, { onDelete: "cascade" }),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  heldByPatientId: integer("held_by_patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ==========================================
// DB RELATIONSHIPS DEFINITION FOR DRIDDLE
// ==========================================
export const usersRelations = relations(users, ({ one, many }) => ({
  doctorProfile: one(doctors, { fields: [users.id], references: [doctors.userId] }),
  patientProfile: one(patients, { fields: [users.id], references: [patients.userId] }),
  refreshTokens: many(refreshTokens),
  notifications: many(notifications),
  auditLogs: many(auditLogs),
}));

export const doctorsRelations = relations(doctors, ({ one, many }) => ({
  user: one(users, { fields: [doctors.userId], references: [users.id] }),
  leaves: many(doctorLeaves),
  appointments: many(appointments),
  slotHolds: many(slotHolds),
}));

export const patientsRelations = relations(patients, ({ one, many }) => ({
  user: one(users, { fields: [patients.userId], references: [users.id] }),
  appointments: many(appointments),
  slotHolds: many(slotHolds),
}));

export const appointmentsRelations = relations(appointments, ({ one, many }) => ({
  patient: one(patients, { fields: [appointments.patientId], references: [patients.id] }),
  doctor: one(doctors, { fields: [appointments.doctorId], references: [doctors.id] }),
  symptom: one(symptoms, { fields: [appointments.id], references: [symptoms.appointmentId] }),
  prescription: one(prescriptions, { fields: [appointments.id], references: [prescriptions.appointmentId] }),
  calendarEvent: one(calendarEvents, { fields: [appointments.id], references: [calendarEvents.appointmentId] }),
  aiVisitSummary: one(aiVisitSummaries, { fields: [appointments.id], references: [aiVisitSummaries.appointmentId] }),
  aiPostVisitSummary: one(aiPostVisitSummaries, { fields: [appointments.id], references: [aiPostVisitSummaries.appointmentId] }),
}));

export const symptomsRelations = relations(symptoms, ({ one }) => ({
  appointment: one(appointments, { fields: [symptoms.appointmentId], references: [appointments.id] }),
}));

export const doctorLeavesRelations = relations(doctorLeaves, ({ one }) => ({
  doctor: one(doctors, { fields: [doctorLeaves.doctorId], references: [doctors.id] }),
}));

export const prescriptionsRelations = relations(prescriptions, ({ one, many }) => ({
  appointment: one(appointments, { fields: [prescriptions.appointmentId], references: [appointments.id] }),
  medications: many(medications),
}));

export const medicationsRelations = relations(medications, ({ one, many }) => ({
  prescription: one(prescriptions, { fields: [medications.prescriptionId], references: [prescriptions.id] }),
  reminders: many(medicationReminders),
}));

export const medicationRemindersRelations = relations(medicationReminders, ({ one }) => ({
  medication: one(medications, { fields: [medicationReminders.medicationId], references: [medications.id] }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
}));

export const calendarEventsRelations = relations(calendarEvents, ({ one }) => ({
  appointment: one(appointments, { fields: [calendarEvents.appointmentId], references: [appointments.id] }),
}));

export const aiVisitSummariesRelations = relations(aiVisitSummaries, ({ one }) => ({
  appointment: one(appointments, { fields: [aiVisitSummaries.appointmentId], references: [appointments.id] }),
}));

export const aiPostVisitSummariesRelations = relations(aiPostVisitSummaries, ({ one }) => ({
  appointment: one(appointments, { fields: [aiPostVisitSummaries.appointmentId], references: [appointments.id] }),
}));

export const refreshTokensRelations = relations(refreshTokens, ({ one }) => ({
  user: one(users, { fields: [refreshTokens.userId], references: [users.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, { fields: [auditLogs.userId], references: [users.id] }),
}));

export const slotHoldsRelations = relations(slotHolds, ({ one }) => ({
  doctor: one(doctors, { fields: [slotHolds.doctorId], references: [doctors.id] }),
  patient: one(patients, { fields: [slotHolds.heldByPatientId], references: [patients.id] }),
}));
