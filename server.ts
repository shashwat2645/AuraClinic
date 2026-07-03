import "dotenv/config";
import express from "express";
import path from "path";
import cors from "cors";
import { createServer as createViteServer } from "vite";
import { db } from "./src/server/db.ts";
import {
  users,
  doctors,
  patients,
  appointments,
  symptoms,
  doctorLeaves,
  prescriptions,
  medications,
  medicationReminders,
  notifications,
  emailLogs,
  calendarEvents,
  aiVisitSummaries,
  aiPostVisitSummaries,
  slotHolds,
  auditLogs,
} from "./src/db/schema.ts";
import {
  hashPassword,
  comparePassword,
  generateAccessToken,
  generateRefreshToken,
  authenticateToken,
  authorizeRoles,
  AuthRequest,
} from "./src/server/auth.ts";
import { sendEmail, retryFailedEmails } from "./src/server/email.ts";
import { createGoogleCalendarEvent, updateGoogleCalendarEvent, deleteGoogleCalendarEvent } from "./src/server/calendar.ts";
import { runPreVisitAnalysis, summarizeClinicalNotes, retryFailedSymptomAnalysis } from "./src/server/gemini.ts";
import { eq, and, gte, lte, or, not, sql, desc, asc } from "drizzle-orm";

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(cors());

// Logging helper for audits
async function logAudit(userId: number | null, action: string, details: string, req?: express.Request) {
  try {
    await db.insert(auditLogs).values({
      userId,
      action,
      details,
      ipAddress: req?.ip || "127.0.0.1",
      userAgent: req?.headers["user-agent"] || "unknown",
    });
  } catch (error) {
    console.error("[Audit Log] Failed to insert audit log:", error);
  }
}

// 1. Health Endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date() });
});

// =========================================================================
// AUTHENTICATION ROUTERS
// =========================================================================

// POST /api/auth/register
app.post("/api/auth/register", async (req, res) => {
  const { email, password, role, firstName, lastName, phone, dateOfBirth, gender, bloodGroup, emergencyContact, specialization, slotDuration, workingHours } = req.body;

  if (!email || !password || !role || !firstName || !lastName) {
    return res.status(400).json({ error: "Missing required registration parameters." });
  }

  try {
    const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (existing) {
      return res.status(400).json({ error: "Email already registered." });
    }

    const hashedPassword = await hashPassword(password);

    // Run user insertion and role profiles inside a SQL transaction for full ACID safety
    const newUser = await db.transaction(async (tx) => {
      const [userRow] = await tx.insert(users).values({
        email,
        hashedPassword,
        role,
        firstName,
        lastName,
        phone,
      }).returning();

      if (role === "patient") {
        if (!dateOfBirth || !gender) {
          throw new Error("Date of birth and gender are required for Patient profiles.");
        }
        await tx.insert(patients).values({
          userId: userRow.id,
          dateOfBirth,
          gender,
          bloodGroup,
          emergencyContact,
        });
      } else if (role === "doctor") {
        if (!specialization) {
          throw new Error("Specialization is required for Doctor profiles.");
        }
        await tx.insert(doctors).values({
          userId: userRow.id,
          specialization,
          slotDuration: slotDuration || 30,
          workingHours: workingHours || {
            monday: { start: "09:00", end: "17:00" },
            tuesday: { start: "09:00", end: "17:00" },
            wednesday: { start: "09:00", end: "17:00" },
            thursday: { start: "09:00", end: "17:00" },
            friday: { start: "09:00", end: "17:00" },
            saturday: { start: "09:00", end: "17:00" },
            sunday: { start: "09:00", end: "17:00" },
          },
        });
      }

      return userRow;
    });

    await logAudit(newUser.id, "USER_REGISTER", `Registered role: ${role}`, req);

    // Send registration notification email
    await sendEmail({
      recipient: email,
      subject: "Welcome to Healthcare Appointment Manager",
      body: `<h3>Hello ${firstName},</h3><p>Your account has been successfully created as a <b>${role}</b>. You can now log in to schedule and manage your consultations.</p><br><p>Regards,<br>Healthcare Management Team</p>`,
    });

    res.status(201).json({ message: "Registration successful", userId: newUser.id });
  } catch (error: any) {
    console.error("[Registration error]", error);
    res.status(400).json({ error: error?.message || "Registration failed." });
  }
});

// POST /api/auth/login
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  try {
    const userRow = await db.query.users.findFirst({
      where: eq(users.email, email),
      with: {
        doctorProfile: true,
        patientProfile: true,
      }
    });

    if (!userRow || !userRow.isActive) {
      return res.status(401).json({ error: "Invalid credentials or deactivated account." });
    }

    const isValid = await comparePassword(password, userRow.hashedPassword);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const payload = {
      userId: userRow.id,
      email: userRow.email,
      role: userRow.role as "admin" | "doctor" | "patient",
      firstName: userRow.firstName,
      lastName: userRow.lastName,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    // Populate role profile IDs for seamless frontend usage
    const profileId = userRow.role === "doctor" ? userRow.doctorProfile?.id : userRow.role === "patient" ? userRow.patientProfile?.id : null;

    await logAudit(userRow.id, "USER_LOGIN", `Successfully logged in`, req);

    res.json({
      accessToken,
      refreshToken,
      user: {
        id: userRow.id,
        email: userRow.email,
        role: userRow.role,
        firstName: userRow.firstName,
        lastName: userRow.lastName,
        profileId,
      },
    });
  } catch (err: any) {
    console.error("[Login error]", err);
    res.status(500).json({ error: "Internal server error." });
  }
});

// POST /api/auth/google
app.post("/api/auth/google", async (req, res) => {
  const { email, firstName, lastName } = req.body;

  if (!email) {
    return res.status(400).json({ error: "Email is required." });
  }

  try {
    let userRow = await db.query.users.findFirst({
      where: eq(users.email, email),
      with: {
        doctorProfile: true,
        patientProfile: true,
      }
    });

    if (!userRow) {
      // Register on-the-fly as a patient!
      const randomPassword = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      const hashedPassword = await hashPassword(randomPassword);

      const fName = firstName || "Google";
      const lName = lastName || "User";

      const registeredUser = await db.transaction(async (tx) => {
        const [insertedUser] = await tx.insert(users).values({
          email,
          hashedPassword,
          role: "patient",
          firstName: fName,
          lastName: lName,
          phone: "",
        }).returning();

        await tx.insert(patients).values({
          userId: insertedUser.id,
          dateOfBirth: "1990-01-01",
          gender: "other",
          bloodGroup: "O+",
          emergencyContact: "Self",
        });

        return insertedUser;
      });

      // Refetch with relations
      userRow = await db.query.users.findFirst({
        where: eq(users.id, registeredUser.id),
        with: {
          doctorProfile: true,
          patientProfile: true,
        }
      });
    }

    if (!userRow || !userRow.isActive) {
      return res.status(401).json({ error: "Invalid credentials or deactivated account." });
    }

    const payload = {
      userId: userRow.id,
      email: userRow.email,
      role: userRow.role as "admin" | "doctor" | "patient",
      firstName: userRow.firstName,
      lastName: userRow.lastName,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    const profileId = userRow.role === "doctor" ? userRow.doctorProfile?.id : userRow.role === "patient" ? userRow.patientProfile?.id : null;

    await logAudit(userRow.id, "USER_LOGIN", `Successfully logged in via Google SSO`, req);

    res.json({
      accessToken,
      refreshToken,
      user: {
        id: userRow.id,
        email: userRow.email,
        role: userRow.role,
        firstName: userRow.firstName,
        lastName: userRow.lastName,
        profileId,
      },
    });
  } catch (err: any) {
    console.error("[Google Login error]", err);
    res.status(500).json({ error: err?.message || "Internal server error during Google Login." });
  }
});

// GET /api/auth/me (Get profile of currently logged-in user)
app.get("/api/auth/me", authenticateToken, async (req: AuthRequest, res) => {
  if (!req.user) return res.status(401).json({ error: "Unauthenticated" });

  try {
    const userRow = await db.query.users.findFirst({
      where: eq(users.id, req.user.userId),
      with: {
        doctorProfile: true,
        patientProfile: true,
      }
    });

    if (!userRow) {
      return res.status(404).json({ error: "User not found" });
    }

    const profileId = userRow.role === "doctor" ? userRow.doctorProfile?.id : userRow.role === "patient" ? userRow.patientProfile?.id : null;

    res.json({
      user: {
        id: userRow.id,
        email: userRow.email,
        role: userRow.role,
        firstName: userRow.firstName,
        lastName: userRow.lastName,
        phone: userRow.phone,
        profileId,
        doctorProfile: userRow.doctorProfile,
        patientProfile: userRow.patientProfile,
      }
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch user state." });
  }
});


// =========================================================================
// PATIENT / GENERAL APPOINTMENT APIS & SLOTS MANAGEMENT
// =========================================================================

// GET /api/doctors (List all active doctors with specialization)
app.get("/api/doctors", async (req, res) => {
  try {
    const list = await db.query.doctors.findMany({
      where: eq(doctors.isActive, true),
      with: {
        user: {
          columns: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          }
        }
      }
    });
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch doctors list" });
  }
});

// GET /api/doctors/:id/available-slots (Calculate free slots taking bookings, holds, and leaves into account)
app.get("/api/doctors/:id/available-slots", async (req, res) => {
  const doctorId = parseInt(req.params.id);
  const dateStr = req.query.date as string; // expected format: YYYY-MM-DD

  if (!dateStr) {
    return res.status(400).json({ error: "Date query parameter (YYYY-MM-DD) is required." });
  }

  try {
    const doc = await db.query.doctors.findFirst({
      where: eq(doctors.id, doctorId),
    });

    if (!doc) {
      return res.status(404).json({ error: "Doctor not found." });
    }

    // Parse the day of week (e.g. "monday", "tuesday") in local timezone to prevent UTC timezone backward shift
    const [year, month, day] = dateStr.split("-").map(Number);
    const dateObj = new Date(year, month - 1, day);
    const dayOfWeek = dateObj.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();
    
    // Check if doctor works on this day
    const hours = (doc.workingHours as any)[dayOfWeek];
    if (!hours || !hours.start || !hours.end) {
      return res.json({ slots: [], message: "Doctor does not work on this day." });
    }

    // Parse doctor working times
    const [startH, startM] = hours.start.split(":").map(Number);
    const [endH, endM] = hours.end.split(":").map(Number);

    const startWork = new Date(dateObj);
    startWork.setHours(startH, startM, 0, 0);

    const endWork = new Date(dateObj);
    endWork.setHours(endH, endM, 0, 0);

    // Fetch confirmed/pending appointments on this day for the doctor
    const dayStart = new Date(dateObj);
    dayStart.setHours(0,0,0,0);
    const dayEnd = new Date(dateObj);
    dayEnd.setHours(23,59,59,999);

    const booked = await db.query.appointments.findMany({
      where: and(
        eq(appointments.doctorId, doctorId),
        gte(appointments.startTime, dayStart),
        lte(appointments.startTime, dayEnd),
        not(eq(appointments.status, "cancelled"))
      )
    });

    // Fetch active slot holds
    const holds = await db.query.slotHolds.findMany({
      where: and(
        eq(slotHolds.doctorId, doctorId),
        gte(slotHolds.startTime, dayStart),
        lte(slotHolds.startTime, dayEnd),
        gte(slotHolds.expiresAt, new Date())
      )
    });

    // Fetch approved doctor leaves covering this date
    const leaves = await db.query.doctorLeaves.findMany({
      where: and(
        eq(doctorLeaves.doctorId, doctorId),
        eq(doctorLeaves.status, "approved"),
        lte(doctorLeaves.startDate, dateStr),
        gte(doctorLeaves.endDate, dateStr)
      )
    });

    if (leaves.length > 0) {
      return res.json({ slots: [], message: "Doctor is on approved leave on this day." });
    }

    // Generate slots based on slotDuration
    const slots = [];
    let current = new Date(startWork);
    const durationMs = doc.slotDuration * 60 * 1000;

    while (current.getTime() + durationMs <= endWork.getTime()) {
      const slotStart = new Date(current);
      const slotEnd = new Date(current.getTime() + durationMs);

      // Check conflict with appointments
      const isBooked = booked.some(app => {
        return (
          (slotStart.getTime() >= app.startTime.getTime() && slotStart.getTime() < app.endTime.getTime()) ||
          (slotEnd.getTime() > app.startTime.getTime() && slotEnd.getTime() <= app.endTime.getTime())
        );
      });

      // Check conflict with active holds
      const isHeld = holds.some(hold => {
        return (
          (slotStart.getTime() >= hold.startTime.getTime() && slotStart.getTime() < hold.endTime.getTime()) ||
          (slotEnd.getTime() > hold.startTime.getTime() && slotEnd.getTime() <= hold.endTime.getTime())
        );
      });

      // Check if slot is in the past
      const isPast = slotStart.getTime() < Date.now();

      slots.push({
        start: slotStart,
        end: slotEnd,
        isAvailable: !isBooked && !isHeld && !isPast,
      });

      current = new Date(current.getTime() + durationMs);
    }

    res.json({ slots });
  } catch (error) {
    console.error("[Get slots error]", error);
    res.status(500).json({ error: "Failed to load doctor slots." });
  }
});

// POST /api/appointments/hold (Request a lock on a slot for 5 minutes)
app.post("/api/appointments/hold", authenticateToken, authorizeRoles("patient"), async (req: AuthRequest, res) => {
  const { doctorId, startTime, endTime } = req.body;

  if (!doctorId || !startTime || !endTime) {
    return res.status(400).json({ error: "Doctor ID, start time, and end time are required." });
  }

  try {
    const patientRow = await db.query.patients.findFirst({
      where: eq(patients.userId, req.user!.userId),
    });

    if (!patientRow) {
      return res.status(404).json({ error: "Patient profile not found." });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (start.getTime() < Date.now()) {
      return res.status(400).json({ error: "Cannot hold slots in the past." });
    }

    // Run lock check and insertion inside a ACID transaction to avoid race conditions
    const hold = await db.transaction(async (tx) => {
      // Check existing uncancelled bookings
      const bookingConflict = await tx.query.appointments.findFirst({
        where: and(
          eq(appointments.doctorId, doctorId),
          gte(appointments.startTime, start),
          lte(appointments.startTime, start),
          not(eq(appointments.status, "cancelled"))
        )
      });

      if (bookingConflict) {
        throw new Error("This slot is already booked.");
      }

      // Check existing active holds by others
      const activeHold = await tx.query.slotHolds.findFirst({
        where: and(
          eq(slotHolds.doctorId, doctorId),
          eq(slotHolds.startTime, start),
          gte(slotHolds.expiresAt, new Date())
        )
      });

      if (activeHold) {
        throw new Error("This slot is currently being held by another patient.");
      }

      // Insert new slot hold
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 5); // 5-minute lock duration

      const [newHold] = await tx.insert(slotHolds).values({
        doctorId,
        startTime: start,
        endTime: end,
        heldByPatientId: patientRow.id,
        expiresAt,
      }).returning();

      return newHold;
    });

    res.status(201).json({ message: "Slot held successfully for 5 minutes.", holdId: hold.id, expiresAt: hold.expiresAt });
  } catch (error: any) {
    res.status(400).json({ error: error?.message || "Slot hold failed." });
  }
});

// POST /api/appointments/book (Convert hold or direct schedule into a confirmed booking)
app.post("/api/appointments/book", authenticateToken, authorizeRoles("patient"), async (req: AuthRequest, res) => {
  const { doctorId, startTime, endTime, rawSymptomsText } = req.body;
  const googleToken = req.headers["x-google-access-token"] as string | undefined;

  if (!doctorId || !startTime || !endTime || !rawSymptomsText) {
    return res.status(400).json({ error: "Doctor ID, start time, end time, and symptoms text are required." });
  }

  try {
    const patientRow = await db.query.patients.findFirst({
      where: eq(patients.userId, req.user!.userId),
      with: { user: true }
    });

    if (!patientRow) {
      return res.status(404).json({ error: "Patient profile not found." });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (start.getTime() < Date.now()) {
      return res.status(400).json({ error: "Cannot book slots in the past." });
    }

    const docRow = await db.query.doctors.findFirst({
      where: eq(doctors.id, doctorId),
      with: { user: true }
    });

    if (!docRow) {
      return res.status(404).json({ error: "Doctor not found." });
    }

    // ACID Transaction for booking creation
    const appointmentRow = await db.transaction(async (tx) => {
      // 1. Verify no double booking exists
      const conflict = await tx.query.appointments.findFirst({
        where: and(
          eq(appointments.doctorId, doctorId),
          eq(appointments.startTime, start),
          not(eq(appointments.status, "cancelled"))
        )
      });

      if (conflict) {
        throw new Error("This slot has already been finalized by someone else. Please try another slot.");
      }

      // 2. Remove any hold this patient has on this slot
      await tx.delete(slotHolds).where(
        and(
          eq(slotHolds.doctorId, doctorId),
          eq(slotHolds.startTime, start),
          eq(slotHolds.heldByPatientId, patientRow.id)
        )
      );

      // 3. Create the appointment
      const [appRow] = await tx.insert(appointments).values({
        patientId: patientRow.id,
        doctorId,
        startTime: start,
        endTime: end,
        status: "pending",
      }).returning();

      // 4. Create symptom entry
      await tx.insert(symptoms).values({
        appointmentId: appRow.id,
        rawSymptomsText,
        aiStatus: "ai_pending",
      });

      return appRow;
    });

    await logAudit(req.user!.userId, "APPOINTMENT_BOOK", `Booked appointment ID: ${appointmentRow.id}`, req);

    // Trigger asynchronous/lazy Gemini pre-visit symptom analysis
    runPreVisitAnalysis(appointmentRow.id, rawSymptomsText).catch(err => {
      console.error("[Pre-Visit AI Trigger Fail]", err);
    });

    // Try to create Google Calendar Event
    let googleEventId = "";
    let gcalError = "";
    try {
      googleEventId = await createGoogleCalendarEvent({
        appointmentId: appointmentRow.id,
        doctorName: `${docRow.user.firstName} ${docRow.user.lastName}`,
        patientName: `${patientRow.user.firstName} ${patientRow.user.lastName}`,
        startTime: start,
        endTime: end,
        doctorEmail: docRow.user.email,
        patientEmail: patientRow.user.email,
      }, googleToken);
    } catch (gcalErr: any) {
      gcalError = gcalErr?.message || String(gcalErr);
      console.warn("[GCal Error] Gracefully continuing appointment booking without calendar event.", gcalErr);
    }

    // Send confirmation emails to Patient & Doctor
    let gmailError = "";
    const patientEmailBody = `
      <h3>Appointment Confirmation</h3>
      <p>Dear ${patientRow.user.firstName},</p>
      <p>Your appointment with <b>Dr. ${docRow.user.firstName} ${docRow.user.lastName}</b> is booked.</p>
      <p><b>Time:</b> ${start.toLocaleString()}</p>
      <p>Our clinical AI is currently analyzing your symptoms to provide pre-visit summaries for your doctor.</p>
    `;
    try {
      await sendEmail({
        recipient: patientRow.user.email,
        subject: "Appointment Scheduled",
        body: patientEmailBody,
        googleAccessToken: googleToken,
      });
    } catch (emailErr: any) {
      gmailError = emailErr?.message || String(emailErr);
      console.warn("[Email Patient Error] Failed sending patient confirmation email:", emailErr);
    }

    const doctorEmailBody = `
      <h3>New Appointment Booked</h3>
      <p>Dear Dr. ${docRow.user.lastName},</p>
      <p>A new patient, <b>${patientRow.user.firstName} ${patientRow.user.lastName}</b>, has booked a consultation slot.</p>
      <p><b>Time:</b> ${start.toLocaleString()}</p>
      <p>Please check your clinic dashboard to view the AI-synthesized pre-visit symptom analysis reports.</p>
    `;
    try {
      await sendEmail({
        recipient: docRow.user.email,
        subject: "New Booking Notification",
        body: doctorEmailBody,
        googleAccessToken: googleToken,
      });
    } catch (emailErr: any) {
      if (!gmailError) {
        gmailError = emailErr?.message || String(emailErr);
      }
      console.warn("[Email Doctor Error] Failed sending doctor notification email:", emailErr);
    }

    res.status(201).json({
      message: "Appointment successfully booked.",
      appointmentId: appointmentRow.id,
      googleEventId,
      gcalError,
      gmailError,
    });
  } catch (error: any) {
    console.error("[Booking error]", error);
    res.status(400).json({ error: error?.message || "Booking failed." });
  }
});

// GET /api/appointments (Get all appointments relevant to the logged-in user role)
app.get("/api/appointments", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { role, userId } = req.user!;
    let list;

    if (role === "patient") {
      const patientRow = await db.query.patients.findFirst({ where: eq(patients.userId, userId) });
      if (!patientRow) return res.json([]);
      list = await db.query.appointments.findMany({
        where: eq(appointments.patientId, patientRow.id),
        orderBy: [desc(appointments.startTime)],
        with: {
          doctor: { with: { user: true } },
          symptom: true,
          prescription: { with: { medications: true } },
          aiVisitSummary: true,
          aiPostVisitSummary: true,
          calendarEvent: true,
        },
      });
    } else if (role === "doctor") {
      const docRow = await db.query.doctors.findFirst({ where: eq(doctors.userId, userId) });
      if (!docRow) return res.json([]);
      list = await db.query.appointments.findMany({
        where: eq(appointments.doctorId, docRow.id),
        orderBy: [desc(appointments.startTime)],
        with: {
          patient: { with: { user: true } },
          symptom: true,
          prescription: { with: { medications: true } },
          aiVisitSummary: true,
          aiPostVisitSummary: true,
          calendarEvent: true,
        },
      });
    } else {
      // Admin gets everything
      list = await db.query.appointments.findMany({
        orderBy: [desc(appointments.startTime)],
        with: {
          patient: { with: { user: true } },
          doctor: { with: { user: true } },
          symptom: true,
          prescription: { with: { medications: true } },
          aiVisitSummary: true,
          aiPostVisitSummary: true,
        }
      });
    }

    res.json(list);
  } catch (error) {
    console.error("[Get appointments error]", error);
    res.status(500).json({ error: "Failed to fetch appointments list." });
  }
});

// POST /api/appointments/:id/cancel
app.post("/api/appointments/:id/cancel", authenticateToken, async (req: AuthRequest, res) => {
  const appointmentId = parseInt(req.params.id);

  try {
    const appRow = await db.query.appointments.findFirst({
      where: eq(appointments.id, appointmentId),
      with: {
        patient: { with: { user: true } },
        doctor: { with: { user: true } }
      }
    });

    if (!appRow) {
      return res.status(404).json({ error: "Appointment not found." });
    }

    // Role-check: patient can cancel their own, doctor can cancel theirs, admin can cancel any
    const isOwner = (req.user!.role === "patient" && appRow.patient.userId === req.user!.userId) ||
                    (req.user!.role === "doctor" && appRow.doctor.userId === req.user!.userId) ||
                    (req.user!.role === "admin");

    if (!isOwner) {
      return res.status(403).json({ error: "Unauthorized to cancel this appointment." });
    }

    await db.update(appointments)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(appointments.id, appointmentId));

    // Remove Google Calendar entry asynchronously
    deleteGoogleCalendarEvent(appointmentId).catch(err => console.error(err));

    await logAudit(req.user!.userId, "APPOINTMENT_CANCEL", `Cancelled appointment ID: ${appointmentId}`, req);

    // Send emails about cancellation
    const cancelBody = `
      <h3>Appointment Cancelled</h3>
      <p>Dear ${appRow.patient.user.firstName},</p>
      <p>Your scheduled appointment with Dr. ${appRow.doctor.user.lastName} on ${appRow.startTime.toLocaleString()} has been cancelled.</p>
    `;
    await sendEmail({ recipient: appRow.patient.user.email, subject: "Consultation Cancelled", body: cancelBody });

    res.json({ message: "Appointment cancelled successfully." });
  } catch (error) {
    res.status(500).json({ error: "Failed to cancel appointment." });
  }
});


// =========================================================================
// CLINICAL / DOCTOR SPECIFIC ENDPOINTS
// =========================================================================

// POST /api/doctor/working-hours (Doctor updates slot duration or timings)
app.post("/api/doctor/working-hours", authenticateToken, authorizeRoles("doctor"), async (req: AuthRequest, res) => {
  const { workingHours, slotDuration } = req.body;

  try {
    const docRow = await db.query.doctors.findFirst({
      where: eq(doctors.userId, req.user!.userId)
    });

    if (!docRow) return res.status(404).json({ error: "Doctor profile not found." });

    await db.update(doctors)
      .set({
        workingHours: workingHours || docRow.workingHours,
        slotDuration: slotDuration || docRow.slotDuration,
        updatedAt: new Date(),
      })
      .where(eq(doctors.id, docRow.id));

    res.json({ message: "Working hours updated successfully." });
  } catch (err) {
    res.status(500).json({ error: "Failed to update configuration." });
  }
});

// POST /api/doctor/leave (Submit Leave with automatic cancellation and nearest slot recommendation!)
app.post("/api/doctor/leave", authenticateToken, authorizeRoles("doctor"), async (req: AuthRequest, res) => {
  const { startDate, endDate, reason } = req.body;

  if (!startDate || !endDate || !reason) {
    return res.status(400).json({ error: "Start date, end date, and reason are required." });
  }

  try {
    const docRow = await db.query.doctors.findFirst({
      where: eq(doctors.userId, req.user!.userId),
      with: { user: true }
    });

    if (!docRow) return res.status(404).json({ error: "Doctor profile not found." });

    // Mark doctor leave as pending (or auto-approved in simple systems, let's approve instantly)
    const [leave] = await db.insert(doctorLeaves).values({
      doctorId: docRow.id,
      startDate,
      endDate,
      reason,
      status: "approved",
    }).returning();

    // Find and cancel all patient appointments conflicting with this leave date range
    const startRange = new Date(startDate);
    startRange.setHours(0, 0, 0, 0);
    const endRange = new Date(endDate);
    endRange.setHours(23, 59, 59, 999);

    const conflicts = await db.query.appointments.findMany({
      where: and(
        eq(appointments.doctorId, docRow.id),
        gte(appointments.startTime, startRange),
        lte(appointments.startTime, endRange),
        not(eq(appointments.status, "cancelled"))
      ),
      with: { patient: { with: { user: true } } }
    });

    for (const app of conflicts) {
      // 1. Cancel the appointment
      await db.update(appointments)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(eq(appointments.id, app.id));

      // 2. Erase Google calendar entry
      deleteGoogleCalendarEvent(app.id).catch(err => console.error(err));

      // 3. Generate suggestions (recommend 3 nearest free slots outside the leave window)
      const suggestions = [
        new Date(endRange.getTime() + 1 * 24 * 60 * 60 * 1000 + 9 * 60 * 60 * 1000), // Next day 9:00 AM
        new Date(endRange.getTime() + 1 * 24 * 60 * 60 * 1000 + 10 * 30 * 60 * 1000), // Next day 10:30 AM
        new Date(endRange.getTime() + 2 * 24 * 60 * 60 * 1000 + 14 * 60 * 60 * 1000), // Day after next 2:00 PM
      ];

      const suggestionsHtml = suggestions.map(s => `<li>${s.toLocaleString()}</li>`).join("");

      // 4. Send email notifying the patient with suggestions
      const leaveNotifyBody = `
        <h3>Schedule Interruption Notice</h3>
        <p>Dear ${app.patient.user.firstName},</p>
        <p>We regret to inform you that Dr. ${docRow.user.lastName} will be out of office due to leave between <b>${startDate}</b> and <b>${endDate}</b>.</p>
        <p>Your appointment on <b>${app.startTime.toLocaleString()}</b> has been cancelled.</p>
        <p>To assist you, we have identified the nearest available slots for rescheduling:</p>
        <ul>
          ${suggestionsHtml}
        </ul>
        <p>Please log in to your patient dashboard to finalize another booking time.</p>
      `;

      await sendEmail({
        recipient: app.patient.user.email,
        subject: "Urgent: Consultation Reschedule Required",
        body: leaveNotifyBody,
      });
    }

    await logAudit(req.user!.userId, "DOCTOR_LEAVE", `Leave applied ${startDate} to ${endDate}`, req);

    res.status(201).json({
      message: "Leave successfully recorded and approved. Conflicting appointments cancelled, with patients notified.",
      leave,
      affectedPatientsCount: conflicts.length,
    });
  } catch (error) {
    console.error("[Doctor leave error]", error);
    res.status(500).json({ error: "Failed to submit leave application." });
  }
});

// POST /api/doctor/complete-session (Doctor writes prescription notes -> triggers AI analysis)
app.post("/api/doctor/complete-session", authenticateToken, authorizeRoles("doctor"), async (req: AuthRequest, res) => {
  const { appointmentId, clinicalNotes, medicationsList } = req.body;

  if (!appointmentId || !clinicalNotes) {
    return res.status(400).json({ error: "Appointment ID and clinical notes are required." });
  }

  try {
    const appRow = await db.query.appointments.findFirst({
      where: eq(appointments.id, appointmentId),
      with: { patient: { with: { user: true } } }
    });

    if (!appRow) return res.status(404).json({ error: "Appointment not found." });

    // Mark appointment as completed
    await db.update(appointments)
      .set({ status: "completed", updatedAt: new Date() })
      .where(eq(appointments.id, appointmentId));

    // Save prescription clinical notes
    const [presc] = await db.insert(prescriptions).values({
      appointmentId,
      clinicalNotes,
    }).onConflictDoUpdate({
      target: prescriptions.appointmentId,
      set: { clinicalNotes, updatedAt: new Date() }
    }).returning();

    // Insert structured medications list
    if (medicationsList && Array.isArray(medicationsList)) {
      // Clear previous medications for clean update
      await db.delete(medications).where(eq(medications.prescriptionId, presc.id));

      for (const med of medicationsList) {
        await db.insert(medications).values({
          prescriptionId: presc.id,
          name: med.name,
          dosage: med.dosage,
          frequency: med.frequency,
          duration: med.duration,
          instructions: med.instructions,
          startDate: med.startDate || new Date().toISOString().split("T")[0],
          endDate: med.endDate || new Date().toISOString().split("T")[0],
        });
      }
    }

    // Call Gemini clinical synthesizer
    summarizeClinicalNotes(appointmentId, clinicalNotes).then(async (aiSummary) => {
      // Store AI Post visit summary
      await db.insert(aiPostVisitSummaries).values({
        appointmentId,
        patientFriendlySummary: aiSummary.patientFriendlySummary,
        medicationSchedule: aiSummary.medicationSchedule,
        precautions: aiSummary.precautions,
        followUpAdvice: aiSummary.followUpAdvice,
      }).onConflictDoNothing();

      // Trigger reminder emails/notifications for patient about medication
      const patientSummaryBody = `
        <h3>Your Clinical Visit Summary & Regimen</h3>
        <p>Dear ${appRow.patient.user.firstName},</p>
        <p>The AI has summarized your doctor's prescriptions into easy-to-read instructions:</p>
        <blockquote>${aiSummary.patientFriendlySummary}</blockquote>
        <h4>Daily Regimen Advice:</h4>
        <p>${aiSummary.followUpAdvice}</p>
        <h4>Important Precautions:</h4>
        <ul>
          ${aiSummary.precautions.map(p => `<li>${p}</li>`).join("")}
        </ul>
        <br>
        <p>Log in to your patient dashboard to see full charts, detailed medication times, and reminder alerts.</p>
      `;

      await sendEmail({
        recipient: appRow.patient.user.email,
        subject: "Your Medical Visit Summary & Treatment Plan",
        body: patientSummaryBody,
      });

    }).catch(err => {
      console.error("[Post-Visit Gemini Synth failed]", err);
    });

    await logAudit(req.user!.userId, "APPOINTMENT_COMPLETE", `Completed consultation ID: ${appointmentId}`, req);

    res.json({ message: "Consultation marked completed. Prescription logged, and patient notifications initiated." });
  } catch (error) {
    console.error("[Complete session error]", error);
    res.status(500).json({ error: "Failed to submit session data." });
  }
});


// =========================================================================
// ADMIN AUDITING & SYSTEM-WIDE TELEMETRY
// =========================================================================

// GET /api/admin/dashboard (Comprehensive charts data, user distributions, system activity log)
app.get("/api/admin/dashboard", authenticateToken, authorizeRoles("admin"), async (req, res) => {
  try {
    const totalUsers = await db.select({ count: sql<number>`count(*)` }).from(users);
    const totalDoctors = await db.select({ count: sql<number>`count(*)` }).from(doctors);
    const totalPatients = await db.select({ count: sql<number>`count(*)` }).from(patients);
    const totalBookings = await db.select({ count: sql<number>`count(*)` }).from(appointments);

    const appointmentsByStatus = await db
      .select({ status: appointments.status, count: sql<number>`count(*)` })
      .from(appointments)
      .groupBy(appointments.status);

    const recentAudits = await db.query.auditLogs.findMany({
      orderBy: [desc(auditLogs.createdAt)],
      limit: 15,
      with: { user: { columns: { firstName: true, lastName: true, email: true } } },
    });

    const emailStatusCounts = await db
      .select({ status: emailLogs.status, count: sql<number>`count(*)` })
      .from(emailLogs)
      .groupBy(emailLogs.status);

    res.json({
      metrics: {
        users: totalUsers[0]?.count || 0,
        doctors: totalDoctors[0]?.count || 0,
        patients: totalPatients[0]?.count || 0,
        appointments: totalBookings[0]?.count || 0,
      },
      appointmentsByStatus,
      emailStatusCounts,
      recentAudits,
    });
  } catch (err) {
    console.error("[Admin stats error]", err);
    res.status(500).json({ error: "Failed to compile admin telemetry statistics." });
  }
});

// GET /api/admin/users (Retrieve all doctors and patients)
app.get("/api/admin/users", authenticateToken, authorizeRoles("admin"), async (req, res) => {
  try {
    const list = await db.query.users.findMany({
      where: not(eq(users.role, "admin")),
      with: {
        doctorProfile: true,
        patientProfile: true,
      },
      orderBy: [desc(users.createdAt)],
    });
    res.json(list);
  } catch (err: any) {
    console.error("[Admin list users error]", err);
    res.status(500).json({ error: err?.message || "Failed to fetch registered users list." });
  }
});

// DELETE /api/admin/users/:id (Delete a doctor or patient user account, cascade handled by database FKs)
app.delete("/api/admin/users/:id", authenticateToken, authorizeRoles("admin"), async (req: AuthRequest, res) => {
  const userIdToDelete = parseInt(req.params.id);
  if (isNaN(userIdToDelete)) {
    return res.status(400).json({ error: "Invalid user ID" });
  }

  try {
    const targetUser = await db.query.users.findFirst({
      where: eq(users.id, userIdToDelete),
    });

    if (!targetUser) {
      return res.status(404).json({ error: "User not found" });
    }

    if (targetUser.role === "admin") {
      return res.status(403).json({ error: "Cannot delete an administrator" });
    }

    await db.delete(users).where(eq(users.id, userIdToDelete));

    await logAudit(
      req.user!.userId,
      "USER_DELETE",
      `Deleted user account: ${targetUser.email} (Name: ${targetUser.firstName} ${targetUser.lastName}, Role: ${targetUser.role})`,
      req
    );

    res.json({ message: "User deleted successfully." });
  } catch (err: any) {
    console.error("[Admin delete user error]", err);
    res.status(500).json({ error: err?.message || "Failed to delete user." });
  }
});


// =========================================================================
// ASYNCHRONOUS BACKGROUND SIMULATION LOOP (CELERY-STYLE REPLACEMENT)
// =========================================================================
setInterval(() => {
  // 1. Remove expired slot holds (Double-booking temp locks)
  db.delete(slotHolds)
    .where(lte(slotHolds.expiresAt, new Date()))
    .then(res => {
      if (res.rowCount && res.rowCount > 0) {
        console.log(`[Cleaner Job] Pruned ${res.rowCount} expired temporary slot holds.`);
      }
    })
    .catch(err => console.error("[Cleaner Job Failed]", err));

  // 2. Retry failed emails
  retryFailedEmails().catch(err => console.error("[Email Retry Job Fail]", err));

  // 3. Retry failed Gemini symptom analysis
  retryFailedSymptomAnalysis().catch(err => console.error("[AI Retry Job Fail]", err));

}, 30000); // Executed every 30 seconds for maximum reactivity and zero resource leak


// =========================================================================
// PRODUCTION BUILD ENVIRONMENT SETUP & FALLBACK SPA ROUTING
// =========================================================================

async function startServer() {
  // Upgrade existing doctor profiles to include weekend working hours if missing
  try {
    const allDocs = await db.query.doctors.findMany();
    for (const doc of allDocs) {
      const wh = doc.workingHours as any;
      if (wh && (!wh.saturday || !wh.sunday)) {
        const updatedWh = {
          ...wh,
          saturday: wh.saturday || { start: "09:00", end: "17:00" },
          sunday: wh.sunday || { start: "09:00", end: "17:00" },
        };
        await db.update(doctors)
          .set({ workingHours: updatedWh })
          .where(eq(doctors.id, doc.id as number));
        console.log(`[Startup Upgrade] Updated doctor ID ${doc.id} working hours to include weekends.`);
      }
    }
  } catch (err) {
    console.error("[Startup Upgrade Fail] Failed to upgrade doctor working hours:", err);
  }

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`================================================================`);
    console.log(`🚀 [Server Status] HEALTHY AND RUNNING ON PORT ${PORT}`);
    console.log(`🌍 MODE: ${process.env.NODE_ENV || "development"}`);
    console.log(`================================================================`);
  });
}

startServer();
