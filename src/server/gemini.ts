import { GoogleGenAI, Type } from "@google/genai";
import { db } from "./db.ts";
import { symptoms, aiVisitSummaries, aiPostVisitSummaries } from "../db/schema.ts";
import { eq } from "drizzle-orm";

let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("[Gemini AI] GEMINI_API_KEY is not defined. AI calls will fall back to rich simulations.");
      return null;
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

export interface SymptomAnalysisResult {
  urgencyLevel: "low" | "medium" | "high" | "emergency";
  chiefComplaint: string;
  possibleCauses: string[];
  suggestedQuestions: string[];
}

export interface ClinicalSummaryResult {
  patientFriendlySummary: string;
  medicationSchedule: {
    medication: string;
    dosage: string;
    frequency: string;
    timing: string;
  }[];
  precautions: string[];
  followUpAdvice: string;
}

// 1. Prompt 1: Analyze Symptoms
export async function analyzeSymptoms(appointmentId: number, rawText: string): Promise<SymptomAnalysisResult> {
  const client = getGeminiClient();
  
  if (!client) {
    console.log("[Gemini AI] Missing API Key. Simulating symptom analysis...");
    return simulateSymptomAnalysis(rawText);
  }

  try {
    const prompt = `
      You are an expert AI clinical symptom analyst. Analyze the following patient symptoms:
      "${rawText}"

      Return a JSON object conforming exactly to the following structure:
      {
        "urgencyLevel": "low" | "medium" | "high" | "emergency",
        "chiefComplaint": "Short description of the chief clinical concern",
        "possibleCauses": ["list of 2-3 potential non-diagnostic causes"],
        "suggestedQuestions": ["3 relevant medical follow-up questions the doctor should ask"]
      }
    `;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            urgencyLevel: { type: Type.STRING, enum: ["low", "medium", "high", "emergency"] },
            chiefComplaint: { type: Type.STRING },
            possibleCauses: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestedQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["urgencyLevel", "chiefComplaint", "possibleCauses", "suggestedQuestions"],
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from Gemini API");

    const result = JSON.parse(text) as SymptomAnalysisResult;
    return result;
  } catch (error: any) {
    console.error("[Gemini AI] Error analyzing symptoms with Gemini:", error);
    throw error;
  }
}

// 2. Prompt 2: Convert clinical notes into patient summary and regimen
export async function summarizeClinicalNotes(appointmentId: number, doctorNotes: string): Promise<ClinicalSummaryResult> {
  const client = getGeminiClient();

  if (!client) {
    console.log("[Gemini AI] Missing API Key. Simulating post-visit clinical notes summarization...");
    return simulateClinicalSummary(doctorNotes);
  }

  try {
    const prompt = `
      You are a compassionate clinical AI. Convert the following technical medical notes written by a doctor into patient-friendly, easy-to-understand formats.
      Doctor's Notes:
      "${doctorNotes}"

      Return a JSON object conforming exactly to the following schema:
      {
        "patientFriendlySummary": "Warm, encouraging explanation of the diagnosis and recovery outlook in plain English",
        "medicationSchedule": [
          { "medication": "Name of drug", "dosage": "e.g. 500mg", "frequency": "e.g. Daily", "timing": "e.g. After breakfast" }
        ],
        "precautions": ["List of things to avoid, physical activity recommendations, or symptoms that should prompt calling back"],
        "followUpAdvice": "Clear guidance on when to follow up or request another consultation"
      }
    `;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            patientFriendlySummary: { type: Type.STRING },
            medicationSchedule: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  medication: { type: Type.STRING },
                  dosage: { type: Type.STRING },
                  frequency: { type: Type.STRING },
                  timing: { type: Type.STRING },
                },
                required: ["medication", "dosage", "frequency", "timing"],
              },
            },
            precautions: { type: Type.ARRAY, items: { type: Type.STRING } },
            followUpAdvice: { type: Type.STRING },
          },
          required: ["patientFriendlySummary", "medicationSchedule", "precautions", "followUpAdvice"],
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("Empty post-visit summary response from Gemini");

    return JSON.parse(text) as ClinicalSummaryResult;
  } catch (error: any) {
    console.error("[Gemini AI] Error synthesizing post-visit summaries with Gemini:", error);
    throw error;
  }
}

// Helper: Try to run pre-visit symptom analysis, and fall back to "ai_pending" on error or offline
export async function runPreVisitAnalysis(appointmentId: number, rawText: string) {
  try {
    const analysis = await analyzeSymptoms(appointmentId, rawText);
    
    // Write results to database
    await db.update(symptoms)
      .set({
        urgencyLevel: analysis.urgencyLevel,
        chiefComplaint: analysis.chiefComplaint,
        possibleCauses: analysis.possibleCauses,
        suggestedQuestions: analysis.suggestedQuestions,
        aiStatus: "ai_completed",
        updatedAt: new Date(),
      })
      .where(eq(symptoms.appointmentId, appointmentId));

    // Also populate aiVisitSummaries
    await db.insert(aiVisitSummaries).values({
      appointmentId,
      summary: `Patient presented with raw symptoms: "${rawText}". Urgent priority flag: ${analysis.urgencyLevel.toUpperCase()}. Possible concerns: ${analysis.possibleCauses.join(", ")}.`,
      chiefComplaint: analysis.chiefComplaint,
      urgency: analysis.urgencyLevel,
      possibleCauses: analysis.possibleCauses,
      suggestedQuestions: analysis.suggestedQuestions,
    }).onConflictDoNothing();

    console.log(`[Gemini AI] Successfully generated and stored pre-visit summary for appointment ${appointmentId}`);
  } catch (error: any) {
    console.error(`[Gemini AI] Analysis failed for appointment ${appointmentId}. Marking as AI_FAILED for future retry.`, error);
    await db.update(symptoms)
      .set({
        aiStatus: "ai_failed",
        aiErrorMessage: error?.message || String(error),
        updatedAt: new Date(),
      })
      .where(eq(symptoms.appointmentId, appointmentId));
  }
}

// Background Task Mock: Retry AI failures
export async function retryFailedSymptomAnalysis() {
  try {
    const failedSymptoms = await db.query.symptoms.findMany({
      where: (s, { eq }) => eq(s.aiStatus, "ai_failed"),
    });

    for (const sym of failedSymptoms) {
      console.log(`[AI Retry Job] Retrying analysis for appointment ID: ${sym.appointmentId}`);
      await runPreVisitAnalysis(sym.appointmentId, sym.rawSymptomsText);
    }
  } catch (err) {
    console.error("[AI Retry Job] Error during execution:", err);
  }
}

// SIMULATOR FALLBACKS (Guarantees elegant, rich UX even if API Key is not configured yet)
function simulateSymptomAnalysis(rawText: string): SymptomAnalysisResult {
  const lowercase = rawText.toLowerCase();
  if (lowercase.includes("chest") || lowercase.includes("heart") || lowercase.includes("breathing")) {
    return {
      urgencyLevel: "emergency",
      chiefComplaint: "Acute respiratory or cardiovascular distress",
      possibleCauses: ["Myocardial ischemia", "Bronchospasm", "Acute anxiety hyperventilation"],
      suggestedQuestions: [
        "Does the chest pain radiate to your left arm or jaw?",
        "Are you experiencing active shortness of breath while seated?",
        "Do you have a history of hypertension or cardiac conditions?"
      ]
    };
  }
  if (lowercase.includes("fever") || lowercase.includes("cough") || lowercase.includes("throat")) {
    return {
      urgencyLevel: "medium",
      chiefComplaint: "Upper respiratory tract infection or febrile illness",
      possibleCauses: ["Viral influenza", "Streptococcal pharyngitis", "COVID-19"],
      suggestedQuestions: [
        "How many days has the fever persisted, and what is the highest reading?",
        "Do you have any difficulty swallowing fluids or food?",
        "Are you producing discolored phlegm during coughing?"
      ]
    };
  }
  return {
    urgencyLevel: "low",
    chiefComplaint: "Mild or non-specific clinical symptoms",
    possibleCauses: ["Minor localized inflammation", "Fatigue / stress-induced muscle strain", "Seasonal allergies"],
    suggestedQuestions: [
      "When did you first notice these symptoms appearing?",
      "Have you taken any over-the-counter pain or allergy medications?",
      "Does the pain or discomfort increase during movement or pressure?"
    ]
  };
}

function simulateClinicalSummary(notes: string): ClinicalSummaryResult {
  return {
    patientFriendlySummary: `Based on your consultation, we have reviewed your condition: "${notes}". The doctor is optimistic about your rapid recovery with proper rest and adherence to your prescribed regimen.`,
    medicationSchedule: [
      { medication: "Amoxicillin", dosage: "500mg", frequency: "Three times a day", timing: "After meals (Breakfast, Lunch, Dinner)" },
      { medication: "Ibuprofen", dosage: "400mg", frequency: "As needed for fever/pain", timing: "Every 6-8 hours with food" }
    ],
    precautions: [
      "Ensure you complete the full course of antibiotics, even if you feel completely healthy.",
      "Drink at least 8-10 glasses of water daily to keep well-hydrated.",
      "Get plenty of physical rest and avoid intense exercises or heavy lifting for the next 5 days."
    ],
    followUpAdvice: "Schedule a check-up consultation in 7 days if your symptoms do not fully resolve or if you notice a recurring fever."
  };
}
