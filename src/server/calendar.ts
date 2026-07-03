import { db } from "./db.ts";
import { calendarEvents, appointments } from "../db/schema.ts";
import { eq } from "drizzle-orm";

export interface CalendarEventData {
  appointmentId: number;
  doctorName: string;
  patientName: string;
  startTime: Date;
  endTime: Date;
  doctorEmail?: string;
  patientEmail?: string;
}

// Simulated/Real Google Calendar Service
export async function createGoogleCalendarEvent(data: CalendarEventData, googleAccessToken?: string): Promise<string> {
  // Check if real Google Access Token is provided
  if (googleAccessToken) {
    try {
      console.log(`[Google Calendar] Attempting to create real event for Appointment ID ${data.appointmentId}`);
      const body = {
        summary: `Consultation with Dr. ${data.doctorName}`,
        description: `Healthcare Consultation Appointment.\nPatient: ${data.patientName}\nDoctor: Dr. ${data.doctorName}\nStatus: Confirmed`,
        start: {
          dateTime: data.startTime.toISOString(),
        },
        end: {
          dateTime: data.endTime.toISOString(),
        },
        attendees: [
          ...(data.doctorEmail ? [{ email: data.doctorEmail }] : []),
          ...(data.patientEmail ? [{ email: data.patientEmail }] : []),
        ],
        reminders: {
          useDefault: true,
        },
      };

      const response = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${googleAccessToken}`,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Google Calendar API response error: ${response.status} - ${errorText}`);
      }

      const eventData = await response.json();
      console.log(`[Google Calendar] Successfully created real event ${eventData.id}`);
      
      // Save it in database
      await db.insert(calendarEvents).values({
        appointmentId: data.appointmentId,
        googleEventId: eventData.id,
        startTime: data.startTime,
        endTime: data.endTime,
      });

      return eventData.id;
    } catch (gcalErr) {
      console.error("[Google Calendar] Real event creation failed:", gcalErr);
      throw gcalErr;
    }
  }

  const eventId = `gcal_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  console.log(`[Google Calendar] Creating event "${eventId}" for Appointment ID ${data.appointmentId}`);

  // Create real event if OAuth token available or Mock it securely in DB
  try {
    await db.insert(calendarEvents).values({
      appointmentId: data.appointmentId,
      googleEventId: eventId,
      startTime: data.startTime,
      endTime: data.endTime,
    });
    console.log(`[Google Calendar] Created event ${eventId} in database`);
    return eventId;
  } catch (error) {
    console.error(`[Google Calendar] Failed to record calendar event:`, error);
    throw error;
  }
}

export async function updateGoogleCalendarEvent(appointmentId: number, startTime: Date, endTime: Date): Promise<void> {
  console.log(`[Google Calendar] Updating event for Appointment ID ${appointmentId} to new timings`);
  try {
    await db.update(calendarEvents)
      .set({
        startTime,
        endTime,
        updatedAt: new Date(),
      })
      .where(eq(calendarEvents.appointmentId, appointmentId));
  } catch (error) {
    console.error("[Google Calendar] Update failed:", error);
  }
}

export async function deleteGoogleCalendarEvent(appointmentId: number): Promise<void> {
  console.log(`[Google Calendar] Deleting event for Appointment ID ${appointmentId}`);
  try {
    await db.delete(calendarEvents).where(eq(calendarEvents.appointmentId, appointmentId));
  } catch (error) {
    console.error("[Google Calendar] Deletion failed:", error);
  }
}
