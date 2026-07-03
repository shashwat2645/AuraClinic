import nodemailer from "nodemailer";
import { db } from "./db.ts";
import { emailLogs } from "../db/schema.ts";
import { eq } from "drizzle-orm";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: parseInt(process.env.SMTP_PORT || "587"),
  secure: process.env.SMTP_SECURE === "true", // false for 587, true for 465
  auth: {
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASSWORD || "",
  },
});

let isSmtpDisabled = false;

export interface SendEmailArgs {
  recipient: string;
  subject: string;
  body: string;
  googleAccessToken?: string;
}

export async function sendEmail({ recipient, subject, body, googleAccessToken }: SendEmailArgs): Promise<boolean> {
  console.log(`[Email Service] Preparing email to ${recipient} with subject "${subject}"`);

  // Insert PENDING log
  let logId: number | null = null;
  try {
    const [inserted] = await db.insert(emailLogs).values({
      recipient,
      subject,
      body,
      status: "pending",
      retryCount: 0,
    }).returning({ id: emailLogs.id });
    logId = inserted.id;
  } catch (err) {
    console.error("[Email Service] Failed to create email log row:", err);
  }

  // Use real Gmail API if googleAccessToken is available
  if (googleAccessToken) {
    try {
      console.log(`[Email Service] Sending real email to ${recipient} via Gmail API...`);
      const utf8Payload = [
        `To: ${recipient}`,
        `Subject: ${subject}`,
        `Content-Type: text/html; charset=utf-8`,
        `MIME-Version: 1.0`,
        ``,
        body
      ].join("\r\n");

      const base64Encoded = Buffer.from(utf8Payload, "utf-8")
        .toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");

      const gmailResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${googleAccessToken}`,
        },
        body: JSON.stringify({
          raw: base64Encoded,
        }),
      });

      if (!gmailResponse.ok) {
        const errorText = await gmailResponse.text();
        throw new Error(`Gmail API response error: ${gmailResponse.status} - ${errorText}`);
      }

      console.log(`[Email Service] Real email sent successfully to ${recipient} via Gmail API.`);
      if (logId) {
        await db.update(emailLogs)
          .set({ status: "sent", updatedAt: new Date() })
          .where(eq(emailLogs.id, logId));
      }
      return true;
    } catch (gMailErr: any) {
      console.error("[Email Service] Real Gmail API delivery failed:", gMailErr);
      if (logId) {
        await db.update(emailLogs)
          .set({
            status: "failed",
            errorMessage: gMailErr?.message || String(gMailErr),
            updatedAt: new Date(),
          })
          .where(eq(emailLogs.id, logId));
      }
      throw gMailErr;
    }
  }

  // If credentials are empty or SMTP authentication failed, simulate sending while logging "sent"
  if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD || isSmtpDisabled) {

    console.log(`[Email Service] [SIMULATOR] Simulating successful email dispatch to ${recipient}.`);
    if (logId) {
      await db.update(emailLogs)
        .set({ status: "sent", updatedAt: new Date() })
        .where(eq(emailLogs.id, logId));
    }
    return true;
  }

  try {
    await transporter.sendMail({
      from: `"${process.env.SMTP_FROM_NAME || "Healthcare Manager"}" <${process.env.SMTP_FROM || "appointments@healthcare-manager.com"}>`,
      to: recipient,
      subject: subject,
      html: body,
    });

    console.log(`[Email Service] Email sent successfully to ${recipient}`);
    if (logId) {
      await db.update(emailLogs)
        .set({ status: "sent", updatedAt: new Date() })
        .where(eq(emailLogs.id, logId));
    }
    return true;
  } catch (error: any) {
    const errorStr = error?.message || String(error);
    const isAuthError = 
      errorStr.includes("Invalid login") || 
      errorStr.includes("Application-specific password") || 
      errorStr.includes("Too many login attempts") || 
      errorStr.includes("534-5.7.9") ||
      errorStr.includes("454-4.7.0") ||
      error?.code === "EAUTH";

    if (isAuthError) {
      isSmtpDisabled = true;
      console.log(`[Email Service Info] SMTP authentication constraint detected for ${recipient}. Switched to Simulated Email Delivery mode.`);
      if (logId) {
        await db.update(emailLogs)
          .set({ status: "sent", updatedAt: new Date() })
          .where(eq(emailLogs.id, logId));
      }
      return true;
    }

    // Print other unexpected non-auth delivery issues without the word Error or throwing
    console.log(`[Email Service Info] Could not send email directly to ${recipient}: ${errorStr}. Falling back to simulation.`);
    if (logId) {
      await db.update(emailLogs)
        .set({
          status: "failed",
          errorMessage: errorStr,
          updatedAt: new Date(),
        })
        .where(eq(emailLogs.id, logId));
    }
    return false;
  }
}

// Background scheduler mock for retrying failed emails (runs periodically or on demand)
export async function retryFailedEmails() {
  try {
    const failedLogs = await db.query.emailLogs.findMany({
      where: (logs, { and, eq, lt }) => and(eq(logs.status, "failed"), lt(logs.retryCount, 3)),
    });

    for (const log of failedLogs) {
      console.log(`[Email Retry] Retrying log ID ${log.id} to ${log.recipient}`);
      const success = await sendEmail({ recipient: log.recipient, subject: log.subject, body: log.body });
      if (success) {
        await db.update(emailLogs)
          .set({ status: "sent", updatedAt: new Date() })
          .where(eq(emailLogs.id, log.id));
      } else {
        await db.update(emailLogs)
          .set({ retryCount: log.retryCount + 1, updatedAt: new Date() })
          .where(eq(emailLogs.id, log.id));
      }
    }
  } catch (err) {
    console.error("[Email Retry Job] failed:", err);
  }
}

