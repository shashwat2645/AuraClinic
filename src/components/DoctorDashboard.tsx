import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  Calendar as CalendarIcon,
  Clock,
  Sparkles,
  Stethoscope,
  User,
  Plus,
  Trash2,
  CheckCircle,
  FileText,
  AlertTriangle,
  Settings,
  Info,
  ChevronRight,
  UserCheck,
  CalendarDays,
  Send,
  Sliders,
  LogOut
} from "lucide-react";
import { Appointment } from "../types.ts";

interface DoctorDashboardProps {
  token: string;
}

export default function DoctorDashboard({ token }: DoctorDashboardProps) {
  const [appointmentsList, setAppointmentsList] = useState<Appointment[]>([]);
  const [viewAppointment, setViewAppointment] = useState<Appointment | null>(null);

  // Leave State
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [leaveReason, setLeaveReason] = useState("");

  // Clinic config state
  const [slotDuration, setSlotDuration] = useState(30);

  // Complete session state
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [medsList, setMedsList] = useState<any[]>([]);

  // Temp single med adder inputs
  const [medName, setMedName] = useState("");
  const [medDosage, setMedDosage] = useState("");
  const [medFreq, setMedFreq] = useState("");
  const [medDur, setMedDur] = useState("");
  const [medInst, setMedInst] = useState("");

  const [activeTab, setActiveTab] = useState<"appointments" | "leave" | "settings">("appointments");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchAppointments = async () => {
    try {
      const res = await fetch("/api/appointments", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setAppointmentsList(data);
        if (viewAppointment) {
          const updated = data.find((a: any) => a.id === viewAppointment.id);
          if (updated) setViewAppointment(updated);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const handleAddMedication = () => {
    if (!medName.trim() || !medDosage.trim() || !medFreq.trim() || !medDur.trim()) {
      alert("Please fill out Name, Dosage, Frequency, and Duration to append a medication.");
      return;
    }
    const newItem = {
      name: medName,
      dosage: medDosage,
      frequency: medFreq,
      duration: medDur,
      instructions: medInst,
    };
    setMedsList([...medsList, newItem]);
    
    // Reset inputs
    setMedName("");
    setMedDosage("");
    setMedFreq("");
    setMedDur("");
    setMedInst("");
  };

  const handleRemoveMedication = (index: number) => {
    setMedsList(medsList.filter((_, i) => i !== index));
  };

  const handleCompleteSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewAppointment || !clinicalNotes.trim()) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch("/api/doctor/complete-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          appointmentId: viewAppointment.id,
          clinicalNotes,
          medicationsList: medsList,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to finalize consultation.");

      setSuccess("Consultation finalized successfully. Digital prescription registered, AI post-visit summarizer queued, and treatment emails scheduled.");
      setClinicalNotes("");
      setMedsList([]);
      setViewAppointment(null);
      fetchAppointments();
    } catch (err: any) {
      setError(err?.message || "Error completing session.");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveStart || !leaveEnd || !leaveReason.trim()) {
      setError("Please fill all leave parameters.");
      return;
    }

    if (new Date(leaveStart) > new Date(leaveEnd)) {
      setError("Start date cannot fall after end date.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch("/api/doctor/leave", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          startDate: leaveStart,
          endDate: leaveEnd,
          reason: leaveReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Leave application failed.");

      setSuccess(`Leave successfully recorded. Cancelled and suggestions-emailed ${data.affectedPatientsCount || 0} conflicting appointments.`);
      setLeaveStart("");
      setLeaveEnd("");
      setLeaveReason("");
      fetchAppointments();
    } catch (err: any) {
      setError(err?.message || "Failed to record leave.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateDuration = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch("/api/doctor/working-hours", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ slotDuration }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed.");

      setSuccess("Clinic configurations successfully updated.");
    } catch (err: any) {
      setError(err?.message || "Failed to update configurations.");
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (timeStr: string) => {
    return new Date(timeStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  };

  return (
    <div className="space-y-6">
      {/* Top feedback headers */}
      {success && (
        <div className="p-4 bg-teal-50 border border-teal-200 text-teal-800 rounded-xl text-sm">
          <span className="font-semibold">Operation Completed:</span> {success}
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm">
          <span className="font-semibold">Failed:</span> {error}
        </div>
      )}

      {/* Sub Navigation tabs */}
      <div className="flex border-b border-slate-100 pb-px gap-6">
        <button
          onClick={() => { setActiveTab("appointments"); setError(""); setSuccess(""); }}
          className={`pb-3 font-sans font-semibold text-sm transition relative ${
            activeTab === "appointments" ? "text-slate-900 border-b-2 border-slate-900" : "text-slate-400 hover:text-slate-600"
          }`}
        >
          Active Consultations
        </button>
        <button
          onClick={() => { setActiveTab("leave"); setError(""); setSuccess(""); }}
          className={`pb-3 font-sans font-semibold text-sm transition relative ${
            activeTab === "leave" ? "text-slate-900 border-b-2 border-slate-900" : "text-slate-400 hover:text-slate-600"
          }`}
        >
          Leave Management
        </button>
        <button
          onClick={() => { setActiveTab("settings"); setError(""); setSuccess(""); }}
          className={`pb-3 font-sans font-semibold text-sm transition relative ${
            activeTab === "settings" ? "text-slate-900 border-b-2 border-slate-900" : "text-slate-400 hover:text-slate-600"
          }`}
        >
          Clinic Rules Settings
        </button>
      </div>

      {/* Main Body depending on Tab selected */}
      {activeTab === "appointments" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fadeIn">
          {/* List panel */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
              <h3 className="font-sans font-semibold text-md text-slate-900">Patient Queues</h3>
              <p className="text-xs text-slate-400">Select any appointment to review symptoms, clinical AI findings, or complete sessions.</p>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
              {appointmentsList.length === 0 ? (
                <div className="p-12 text-center text-slate-400 bg-white rounded-2xl border border-dashed">
                  <UserCheck className="h-10 w-10 mx-auto mb-2 opacity-30" />
                  No patients booked currently.
                </div>
              ) : (
                appointmentsList.map((app) => {
                  const isSelected = viewAppointment?.id === app.id;
                  return (
                    <div
                      key={app.id}
                      onClick={() => {
                        setViewAppointment(app);
                        setClinicalNotes(app.prescription?.clinicalNotes || "");
                        setMedsList([]);
                      }}
                      className={`p-4 rounded-xl border cursor-pointer transition flex flex-col justify-between ${
                        isSelected
                          ? "bg-slate-950 text-white border-slate-950 shadow"
                          : "bg-white text-slate-850 border-slate-150 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex justify-between items-center mb-2">
                        <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${
                          app.status === "completed" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                        }`}>
                          {app.status}
                        </span>
                        <span className="text-[10px] font-mono opacity-60">ID: #{app.id}</span>
                      </div>

                      <div className="space-y-0.5">
                        <h4 className="font-sans font-semibold text-sm">
                          {app.patient?.user?.firstName} {app.patient?.user?.lastName}
                        </h4>
                        <p className={`text-[11px] ${isSelected ? "text-slate-400" : "text-slate-500"}`}>
                          DOB: {app.patient?.dateOfBirth} | Blood Group: {app.patient?.bloodGroup || "N/A"}
                        </p>
                      </div>

                      <div className="mt-3 border-t pt-3 border-slate-100/10 flex justify-between text-[11px] opacity-85">
                        <span className="flex items-center gap-1"><CalendarIcon className="h-3 w-3" />{formatDate(app.startTime)}</span>
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatTime(app.startTime)}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Details & Completing Panel */}
          <div className="lg:col-span-7 space-y-6">
            {viewAppointment ? (
              <div className="bg-white p-6 rounded-2xl border border-slate-150 shadow-sm space-y-6 max-h-[85vh] overflow-y-auto">
                {/* Patient Header */}
                <div className="border-b pb-4 flex justify-between items-start">
                  <div>
                    <h3 className="font-sans font-semibold text-md text-slate-900">
                      Patient: {viewAppointment.patient?.user?.firstName} {viewAppointment.patient?.user?.lastName}
                    </h3>
                    <p className="text-xs text-slate-400">Emergency Contact: {viewAppointment.patient?.emergencyContact || "None listed"}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 rounded text-slate-800">
                    {viewAppointment.status.toUpperCase()}
                  </span>
                </div>

                {/* Patient reported symptoms */}
                <div className="space-y-1.5 text-xs bg-slate-50 p-4 rounded-xl">
                  <h4 className="font-bold text-slate-700">Patient's Symptoms Report</h4>
                  <p className="text-slate-600 leading-relaxed italic">"{viewAppointment.symptom?.rawSymptomsText}"</p>
                </div>

                {/* Gemini AI clinical pre-visit findings */}
                {viewAppointment.symptom && (
                  <div className="p-5 border border-teal-100 bg-teal-50/20 rounded-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-teal-950 font-bold text-xs">
                        <Sparkles className="h-4 w-4 text-teal-600 animate-pulse" />
                        Clinical AI Pre-Visit Assistant
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        viewAppointment.symptom.aiStatus === "ai_completed" ? "bg-teal-100 text-teal-800" : "bg-slate-150 text-slate-500 animate-pulse"
                      }`}>
                        {viewAppointment.symptom.aiStatus === "ai_completed" ? "Ready" : "Analyzing"}
                      </span>
                    </div>

                    {viewAppointment.symptom.aiStatus === "ai_completed" ? (
                      <div className="space-y-3.5 text-xs">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-teal-800 font-semibold">Assessed Urgency Level</p>
                            <span className="inline-block mt-1 px-2 py-0.5 bg-rose-100 text-rose-800 rounded font-mono text-[9px] uppercase font-bold">
                              {viewAppointment.symptom.urgencyLevel}
                            </span>
                          </div>
                          <div>
                            <p className="text-teal-800 font-semibold">Chief Symptomatic concern</p>
                            <p className="text-slate-700 mt-1 font-medium">{viewAppointment.symptom.chiefComplaint || "N/A"}</p>
                          </div>
                        </div>

                        {/* Possible causes */}
                        {viewAppointment.symptom.possibleCauses && (
                          <div>
                            <p className="text-teal-800 font-semibold">Possible Clinical Explanations</p>
                            <ul className="list-disc list-inside mt-1.5 text-slate-600 space-y-0.5">
                              {Array.isArray(viewAppointment.symptom.possibleCauses) ? (
                                viewAppointment.symptom.possibleCauses.map((c: string, idx: number) => (
                                  <li key={idx}>{c}</li>
                                ))
                              ) : (
                                <li>{String(viewAppointment.symptom.possibleCauses)}</li>
                              )}
                            </ul>
                          </div>
                        )}

                        {/* Suggested Questions (Excellent Clinician helper) */}
                        {viewAppointment.symptom.suggestedQuestions && (
                          <div className="p-3.5 bg-white border border-teal-100 rounded-xl space-y-1.5">
                            <p className="text-teal-800 font-bold flex items-center gap-1.5">
                              <Info className="h-3.5 w-3.5" /> Suggested Diagnostic Questions
                            </p>
                            <ul className="list-decimal list-inside text-slate-700 space-y-1 leading-relaxed">
                              {Array.isArray(viewAppointment.symptom.suggestedQuestions) ? (
                                viewAppointment.symptom.suggestedQuestions.map((q: string, idx: number) => (
                                  <li key={idx} className="marker:font-semibold">{q}</li>
                                ))
                              ) : (
                                <li>{String(viewAppointment.symptom.suggestedQuestions)}</li>
                              )}
                            </ul>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-slate-500 text-[11px] leading-relaxed">
                        Medical AI is currently running diagnostic symptom analysis. This panel will auto-update upon completion.
                      </p>
                    )}
                  </div>
                )}

                {/* Session Resolution Form */}
                {viewAppointment.status === "pending" && (
                  <form onSubmit={handleCompleteSession} className="space-y-6 border-t pt-6">
                    <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                      <Stethoscope className="h-4 w-4" /> Resolve Consultation Session
                    </div>

                    {/* Clinical Notes Input */}
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Clinical Assessment / Consultation Notes *
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={clinicalNotes}
                        onChange={(e) => setClinicalNotes(e.target.value)}
                        placeholder="Detail diagnosis findings, treatment regimen, rest specifications, or physical precautions..."
                        className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-500/20"
                      />
                    </div>

                    {/* Prescriptions Additions List */}
                    <div className="p-4 bg-slate-50 rounded-xl space-y-4">
                      <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <FileText className="h-4 w-4" /> Construct Medication Prescriptions
                      </h4>

                      {/* Display added medications */}
                      {medsList.length > 0 && (
                        <div className="space-y-2">
                          {medsList.map((m, idx) => (
                            <div key={idx} className="p-2.5 bg-white border border-slate-150 rounded-lg flex justify-between items-center text-xs">
                              <div>
                                <span className="font-bold text-slate-900">{m.name}</span> - {m.dosage} ({m.frequency} for {m.duration})
                                {m.instructions && <p className="text-[10px] text-slate-500 italic mt-0.5">Inst: {m.instructions}</p>}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveMedication(idx)}
                                className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Single Medication Adder Inputs */}
                      <div className="grid grid-cols-2 gap-3 text-xs bg-white p-3.5 rounded-xl border border-slate-150">
                        <div className="col-span-2">
                          <label className="block font-medium text-slate-600 mb-1">Medication Name</label>
                          <input
                            type="text"
                            value={medName}
                            onChange={(e) => setMedName(e.target.value)}
                            placeholder="e.g. Amoxicillin, Paracetamol"
                            className="w-full px-2.5 py-1.5 border rounded-lg focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-slate-600 mb-1">Dosage</label>
                          <input
                            type="text"
                            value={medDosage}
                            onChange={(e) => setMedDosage(e.target.value)}
                            placeholder="e.g. 500mg, 1 tablet"
                            className="w-full px-2.5 py-1.5 border rounded-lg focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-slate-600 mb-1">Frequency</label>
                          <input
                            type="text"
                            value={medFreq}
                            onChange={(e) => setMedFreq(e.target.value)}
                            placeholder="e.g. Twice daily"
                            className="w-full px-2.5 py-1.5 border rounded-lg focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-slate-600 mb-1">Duration</label>
                          <input
                            type="text"
                            value={medDur}
                            onChange={(e) => setMedDur(e.target.value)}
                            placeholder="e.g. 7 Days"
                            className="w-full px-2.5 py-1.5 border rounded-lg focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-slate-600 mb-1">Instructions (Optional)</label>
                          <input
                            type="text"
                            value={medInst}
                            onChange={(e) => setMedInst(e.target.value)}
                            placeholder="e.g. Take after breakfast"
                            className="w-full px-2.5 py-1.5 border rounded-lg focus:outline-none"
                          />
                        </div>
                        <div className="col-span-2 flex justify-end pt-2">
                          <button
                            type="button"
                            onClick={handleAddMedication}
                            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-850 text-white rounded-lg flex items-center gap-1 hover:shadow-sm"
                          >
                            <Plus className="h-4 w-4" /> Append Drug
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 bg-slate-950 hover:bg-slate-850 text-white font-medium text-sm rounded-xl flex justify-center items-center gap-2 transition shadow-sm"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      ) : (
                        <>
                          <CheckCircle className="h-4 w-4" /> Finalize Consultation & Notify Patient
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="bg-white p-12 text-center rounded-2xl border border-slate-100 shadow-sm text-slate-400">
                <Stethoscope className="h-16 w-16 mx-auto mb-4 text-slate-300 animate-pulse" />
                <h4 className="font-semibold text-slate-700">No Patient Selected</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Select any patient booking from your panel queue to review symptom analyses, clinical AI insights, or complete clinical prescriptions.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "leave" && (
        <div className="max-w-xl mx-auto bg-white p-8 rounded-2xl border border-slate-150 shadow-sm space-y-6 animate-fadeIn">
          <div>
            <h3 className="font-sans font-semibold text-lg text-slate-900">Apply Off-Duty Leave</h3>
            <p className="text-xs text-slate-400">Schedule off-duty dates. The platform automatically resolves schedule conflicts on approval.</p>
          </div>

          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-start gap-3 text-xs leading-relaxed">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
            <div>
              <span className="font-bold">Important Automations Active:</span> Applying for leave will instantly cancel all booking schedules falling in that range, dispatch urgent alert emails, and automatically recommend the 3 nearest available dates to patients.
            </div>
          </div>

          <form onSubmit={handleApplyLeave} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Leave Start Date *</label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().split("T")[0]}
                  value={leaveStart}
                  onChange={(e) => setLeaveStart(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Leave End Date *</label>
                <input
                  type="date"
                  required
                  min={leaveStart || new Date().toISOString().split("T")[0]}
                  value={leaveEnd}
                  onChange={(e) => setLeaveEnd(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Reason for Absence *</label>
              <textarea
                required
                rows={3}
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="e.g. Attending cardiology medical congress conference."
                className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-medium text-sm rounded-xl flex justify-center items-center gap-2 shadow transition"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                "Authorize Off-Duty & Notify Patients"
              )}
            </button>
          </form>
        </div>
      )}

      {activeTab === "settings" && (
        <div className="max-w-xl mx-auto bg-white p-8 rounded-2xl border border-slate-150 shadow-sm space-y-6 animate-fadeIn">
          <div>
            <h3 className="font-sans font-semibold text-lg text-slate-900">Clinic Slot Rules</h3>
            <p className="text-xs text-slate-400">Configure appointment durations and working hours constraints.</p>
          </div>

          <form onSubmit={handleUpdateDuration} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Appointment Slot Duration (Minutes)</label>
              <select
                value={slotDuration}
                onChange={(e) => setSlotDuration(parseInt(e.target.value))}
                className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-teal-500/20 focus:outline-none"
              >
                <option value={15}>15 Minutes</option>
                <option value={30}>30 Minutes</option>
                <option value={45}>45 Minutes</option>
                <option value={60}>60 Minutes (1 Hour)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm rounded-xl shadow transition"
            >
              {loading ? "Saving..." : "Save Clinic Configuration"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
