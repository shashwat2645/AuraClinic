import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  Calendar as CalendarIcon,
  Clock,
  HeartPulse,
  Activity,
  AlertCircle,
  FileText,
  User,
  PlusCircle,
  XCircle,
  ChevronRight,
  CheckCircle,
  Sparkles,
  RefreshCw,
  Bell,
  Stethoscope,
  ListTodo
} from "lucide-react";
import { Appointment, Doctor } from "../types.ts";
import { googleSignIn, logoutGoogle, initAuth } from "../lib/googleAuth.ts";

interface PatientDashboardProps {
  token: string;
}

export default function PatientDashboard({ token }: PatientDashboardProps) {
  const [appointmentsList, setAppointmentsList] = useState<Appointment[]>([]);
  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  
  // Google Sync Auth State
  const [googleUser, setGoogleUser] = useState<any>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(() => {
    return typeof window !== "undefined" ? localStorage.getItem("google_access_token") : null;
  });
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);

  const getLocalDateString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Booking State
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [bookingDate, setBookingDate] = useState<string>(getLocalDateString());
  const [availableSlots, setAvailableSlots] = useState<any[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<any | null>(null);
  const [symptomsText, setSymptomsText] = useState("");
  const [holdInfo, setHoldInfo] = useState<any | null>(null);
  const [countdown, setCountdown] = useState<number>(300); // 5 minutes in seconds

  // Selected Appointment for Detailed treatment view
  const [viewAppointment, setViewAppointment] = useState<Appointment | null>(null);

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
        // Automatically set view appointment if it matches
        if (viewAppointment) {
          const updated = data.find((a: any) => a.id === viewAppointment.id);
          if (updated) setViewAppointment(updated);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDoctors = async () => {
    try {
      const res = await fetch("/api/doctors");
      const data = await res.json();
      if (res.ok) setDoctorsList(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchAppointments();
    fetchDoctors();

    // Hook up Google Auth status
    const unsub = initAuth(
      (user, gToken) => {
        setGoogleUser(user);
        setGoogleToken(gToken);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => unsub();
  }, []);

  const handleConnectGoogle = async () => {
    setIsConnectingGoogle(true);
    setError("");
    setSuccess("");
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setGoogleToken(result.accessToken);
        setSuccess("Successfully connected your Google Workspace account! Automatic sync is now active.");
      }
    } catch (err: any) {
      console.error("Google connect error:", err);
      setError("Failed to connect your Google account. Please make sure to complete the login.");
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    setError("");
    setSuccess("");
    try {
      await logoutGoogle();
      setGoogleUser(null);
      setGoogleToken(null);
      setSuccess("Successfully disconnected your Google Workspace account.");
    } catch (err) {
      console.error(err);
      setError("Failed to disconnect Google account.");
    }
  };

  // Fetch available slots for the selected doctor and date
  useEffect(() => {
    if (selectedDoctor && bookingDate) {
      setSelectedSlot(null);
      setHoldInfo(null);
      setError("");
      
      const fetchSlots = async () => {
        try {
          const res = await fetch(`/api/doctors/${selectedDoctor.id}/available-slots?date=${bookingDate}`);
          const data = await res.json();
          if (res.ok) {
            setAvailableSlots(data.slots || []);
          } else {
            setError(data.error || "Failed to load slots.");
          }
        } catch (err) {
          setError("Network error fetching slot calendar.");
        }
      };
      fetchSlots();
    }
  }, [selectedDoctor, bookingDate]);

  // Countdown timer for Slot Hold Lock
  useEffect(() => {
    if (!holdInfo) return;

    setCountdown(300); // 5 minutes
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setHoldInfo(null);
          setSelectedSlot(null);
          setError("Your slot hold has expired. Please select the slot again to renew your lock.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [holdInfo]);

  // Handle slot lock / hold request
  const handleHoldSlot = async (slot: any) => {
    if (!selectedDoctor) return;
    setError("");
    setSuccess("");
    setHoldInfo(null);

    try {
      const res = await fetch("/api/appointments/hold", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          doctorId: selectedDoctor.id,
          startTime: slot.start,
          endTime: slot.end,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not hold slot.");

      setSelectedSlot(slot);
      setHoldInfo(data);
    } catch (err: any) {
      setError(err?.message || "Slot hold failed.");
    }
  };

  // Submit complete appointment book
  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor || !selectedSlot || !symptomsText.trim()) {
      setError("Please fill out your symptoms so our clinical AI and doctor can prepare for your visit.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch("/api/appointments/book", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(googleToken ? { "x-google-access-token": googleToken } : {}),
        },
        body: JSON.stringify({
          doctorId: selectedDoctor.id,
          startTime: selectedSlot.start,
          endTime: selectedSlot.end,
          rawSymptomsText: symptomsText,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Booking failed.");

      let successMsg = "Your appointment has been successfully booked! Checking doctor details and initiating pre-visit symptom analysis...";
      if (data.gcalError || data.gmailError) {
        successMsg += " (Google Workspace Sync Notice: ";
        const notices: string[] = [];
        if (data.gcalError) {
          notices.push(`Google Calendar Sync Error: ${data.gcalError}`);
        }
        if (data.gmailError) {
          notices.push(`Gmail Dispatch Error: ${data.gmailError}`);
        }
        successMsg += notices.join(" | ") + ")";
      }
      setSuccess(successMsg);
      
      // Reset Booking Panel
      setSelectedDoctor(null);
      setSelectedSlot(null);
      setHoldInfo(null);
      setSymptomsText("");
      
      // Refresh Lists
      fetchAppointments();
    } catch (err: any) {
      setError(err?.message || "Appointment booking failed.");
    } finally {
      setLoading(false);
    }
  };

  // Cancel Appointment
  const handleCancelAppointment = async (appId: number) => {
    if (!window.confirm("Are you sure you want to cancel this appointment? This will notify your doctor immediately.")) return;

    try {
      const res = await fetch(`/api/appointments/${appId}/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess("Appointment successfully cancelled. Cancellation alerts dispatched.");
        fetchAppointments();
      } else {
        setError(data.error || "Failed to cancel.");
      }
    } catch (err) {
      setError("Network error cancelling appointment.");
    }
  };

  const formatTime = (timeStr: string) => {
    return new Date(timeStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  };

  return (
    <div className="space-y-8">
      {/* Upper Status Notifications Banner */}
      {success && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-teal-50 border border-teal-200 text-teal-800 rounded-xl text-sm flex items-start gap-3"
        >
          <CheckCircle className="h-5 w-5 shrink-0 text-teal-600 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold">Success:</span> {success}
          </div>
          <button onClick={() => setSuccess("")} className="text-teal-800 hover:text-teal-950 font-medium text-xs">Dismiss</button>
        </motion.div>
      )}

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm flex items-start gap-3"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold">Notice:</span> {error}
          </div>
          <button onClick={() => setError("")} className="text-rose-800 hover:text-rose-950 font-medium text-xs">Dismiss</button>
        </motion.div>
      )}

      {/* Google Workspace Integration Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col md:flex-row items-center justify-between gap-4 animate-fadeIn">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-teal-500/10 rounded-xl text-teal-400 shrink-0">
            <Sparkles className="h-6 w-6 animate-pulse" />
          </div>
          <div>
            <h4 className="font-sans font-semibold text-sm">Google Workspace Integration</h4>
            <p className="text-slate-400 text-xs mt-0.5 font-sans">
              {googleToken
                ? "Connected! Real-time Gmail notifications and Google Calendar event synchronization are active."
                : "Connect your Google account to automatically sync consultation appointments to Google Calendar and send Gmail confirmations."}
            </p>
          </div>
        </div>
        <div className="shrink-0">
          {googleToken ? (
            <div className="flex items-center gap-3">
              {googleUser?.email && (
                <span className="text-xs text-slate-400 font-mono hidden md:inline">{googleUser.email}</span>
              )}
              <button
                type="button"
                onClick={handleDisconnectGoogle}
                className="px-4 py-2 bg-slate-800 text-slate-200 border border-slate-700 text-xs font-medium rounded-xl hover:bg-slate-700 hover:text-white transition cursor-pointer"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleConnectGoogle}
              disabled={isConnectingGoogle}
              className="px-4 py-2 bg-teal-500 text-slate-950 text-xs font-semibold rounded-xl hover:bg-teal-400 disabled:bg-slate-800 disabled:text-slate-500 transition flex items-center gap-2 cursor-pointer font-bold"
            >
              {isConnectingGoogle ? "Connecting..." : "Connect Google Account"}
            </button>
          )}
        </div>
      </div>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: List of bookings / appointments */}
        <div className="lg:col-span-5 space-y-6">
          <div className="flex justify-between items-center bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div>
              <h3 className="font-sans font-semibold text-lg text-slate-900">Your Consultations</h3>
              <p className="text-slate-500 text-xs">View schedules, treatment summaries, or request a new booking.</p>
            </div>
            <button
              onClick={() => {
                // Pre-select first doctor to trigger booking panel
                if (doctorsList.length > 0) {
                  setSelectedDoctor(doctorsList[0]);
                }
              }}
              className="p-2 bg-teal-600 text-white rounded-xl hover:bg-teal-700 transition flex items-center gap-2 text-xs font-medium"
            >
              <PlusCircle className="h-4 w-4" /> Book Slot
            </button>
          </div>

          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
            {appointmentsList.length === 0 ? (
              <div className="text-center p-12 bg-white rounded-2xl border border-dashed border-slate-200 text-slate-400">
                <CalendarIcon className="h-12 w-12 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">No appointments scheduled.</p>
                <p className="text-xs text-slate-400 mt-1">Book your first session with one of our specialists.</p>
              </div>
            ) : (
              appointmentsList.map((app) => {
                const isSelected = viewAppointment?.id === app.id;
                return (
                  <motion.div
                    key={app.id}
                    onClick={() => setViewAppointment(app)}
                    className={`p-5 rounded-2xl border transition cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? "bg-slate-950 text-white border-slate-950 shadow-md"
                        : "bg-white text-slate-900 border-slate-150 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          app.status === "completed"
                            ? "bg-emerald-100 text-emerald-800"
                            : app.status === "pending"
                            ? "bg-amber-100 text-amber-800"
                            : app.status === "cancelled"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-blue-100 text-blue-800"
                        }`}>
                          {app.status}
                        </span>
                        {app.symptom?.aiStatus === "ai_completed" && (
                          <span className="ml-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 uppercase tracking-wider">
                            AI-Analyzed
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-mono font-medium opacity-60">
                        ID: #{app.id}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h4 className={`font-sans font-semibold text-sm ${isSelected ? "text-white" : "text-slate-900"}`}>
                        Dr. {app.doctor?.user?.firstName} {app.doctor?.user?.lastName}
                      </h4>
                      <p className={`text-xs ${isSelected ? "text-slate-400" : "text-slate-500"}`}>
                        {app.doctor?.specialization}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center gap-4 text-xs border-t pt-4 border-slate-100/10">
                      <div className="flex items-center gap-1.5 opacity-80">
                        <CalendarIcon className="h-3.5 w-3.5" />
                        <span>{formatDate(app.startTime)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 opacity-80">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{formatTime(app.startTime)} - {formatTime(app.endTime)}</span>
                      </div>
                    </div>

                    {app.status === "pending" && (
                      <div className="mt-4 flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCancelAppointment(app.id);
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-rose-500 hover:bg-rose-50/10 rounded-lg flex items-center gap-1"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Cancel Booking
                        </button>
                      </div>
                    )}
                  </motion.div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Dynamic Form / Detail Panel */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* 1. Book New Appointment Section */}
          {selectedDoctor && (
            <div className="bg-white p-6 rounded-2xl border border-slate-150 shadow-sm space-y-6">
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-teal-600 animate-pulse" />
                  <h3 className="font-sans font-semibold text-md text-slate-900">Book Consultations Slot</h3>
                </div>
                <button
                  onClick={() => setSelectedDoctor(null)}
                  className="text-xs text-slate-500 hover:text-slate-950 font-medium"
                >
                  Close Panel
                </button>
              </div>

              {/* Form Input fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Select Clinician</label>
                  <select
                    value={selectedDoctor.id}
                    onChange={(e) => {
                      const found = doctorsList.find(d => d.id === parseInt(e.target.value));
                      if (found) setSelectedDoctor(found);
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  >
                    {doctorsList.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        Dr. {doc.user?.firstName} {doc.user?.lastName} ({doc.specialization})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Select Consultation Date</label>
                  <input
                    type="date"
                    min={getLocalDateString()}
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
              </div>

              {/* Slot Grid Selection */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  Available Slots for {formatDate(bookingDate)} (Select one to Lock)
                </label>
                
                {availableSlots.length === 0 ? (
                  <div className="p-6 bg-slate-50 text-slate-500 text-xs text-center rounded-xl border border-dashed">
                    No slots are available on this day. The doctor may be off-duty or fully booked.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
                    {availableSlots.map((slot, index) => {
                      const isSelected = selectedSlot && new Date(selectedSlot.start).getTime() === new Date(slot.start).getTime();
                      return (
                        <button
                          key={index}
                          type="button"
                          disabled={!slot.isAvailable}
                          onClick={() => handleHoldSlot(slot)}
                          className={`p-2.5 rounded-xl text-xs font-medium font-mono text-center transition border ${
                            isSelected
                              ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                              : slot.isAvailable
                              ? "bg-white text-slate-800 border-slate-200 hover:border-slate-400"
                              : "bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed"
                          }`}
                        >
                          {new Date(slot.start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Double Booking & Race Condition Prevention Lock Banner */}
              {holdInfo && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 text-amber-600 animate-spin" />
                    <div>
                      <h4 className="text-xs font-bold">Slot Lock Confirmed (Temporary Hold)</h4>
                      <p className="text-[11px] opacity-85">This slot has been locked exclusively for you. Fill symptoms below to book.</p>
                    </div>
                  </div>
                  <div className="px-3 py-1.5 bg-amber-100 rounded-lg text-xs font-bold font-mono">
                    {Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, "0")}
                  </div>
                </motion.div>
              )}

              {/* Complete Booking Form with Symptoms */}
              {selectedSlot && (
                <form onSubmit={handleBookAppointment} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Describe your clinical symptoms and chief complaints *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={symptomsText}
                      onChange={(e) => setSymptomsText(e.target.value)}
                      placeholder="e.g. Mild headache and low grade fever starting yesterday afternoon. Feeling fatigued."
                      className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    />
                    <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-1">
                      <Sparkles className="h-3 w-3 text-teal-500" />
                      Symptom descriptions are analyzed in real-time by our medical AI model to flag clinical urgencies.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !holdInfo}
                    className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-medium text-sm rounded-xl flex justify-center items-center gap-2 shadow-sm transition"
                  >
                    {loading ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <CheckCircle className="h-4 w-4" /> Finalize Consultation Booking
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* 2. Detailed Medical & Clinical AI Summary Portal */}
          {viewAppointment ? (
            <div className="bg-white p-6 rounded-2xl border border-slate-150 shadow-sm space-y-6">
              <div className="flex justify-between items-start border-b pb-4">
                <div>
                  <h3 className="font-sans font-semibold text-md text-slate-950">Consultation Summary</h3>
                  <p className="text-xs text-slate-400">Appointment ID: #{viewAppointment.id}</p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 rounded-full text-slate-800">
                    {viewAppointment.status.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Consultation details */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl">
                <div>
                  <p className="text-slate-400">Clinician</p>
                  <p className="font-bold text-slate-800">Dr. {viewAppointment.doctor?.user?.firstName} {viewAppointment.doctor?.user?.lastName}</p>
                  <p className="text-slate-500">{viewAppointment.doctor?.specialization}</p>
                </div>
                <div>
                  <p className="text-slate-400">Time & Location</p>
                  <p className="font-bold text-slate-800">{formatDate(viewAppointment.startTime)}</p>
                  <p className="text-slate-500">{formatTime(viewAppointment.startTime)} - {formatTime(viewAppointment.endTime)}</p>
                </div>
              </div>

              {/* Clinical Symptoms */}
              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-slate-700">Patient Symptoms Logged</h4>
                <div className="p-3.5 bg-slate-50 rounded-xl text-slate-600 leading-relaxed italic border-l-2 border-slate-300">
                  "{viewAppointment.symptom?.rawSymptomsText}"
                </div>
              </div>

              {/* AI Symptom Pre-Visit Analysis (If Completed) */}
              {viewAppointment.symptom?.aiStatus === "ai_completed" && viewAppointment.symptom?.urgencyLevel && (
                <div className="p-4 bg-teal-50/50 border border-teal-100 rounded-xl space-y-3">
                  <h4 className="text-xs font-bold text-teal-950 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-teal-600 animate-pulse" /> Clinical AI Pre-Visit Findings
                  </h4>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="text-teal-800 font-medium">Assessed Urgency</p>
                      <span className={`inline-block mt-1 px-2.5 py-0.5 rounded font-bold text-[10px] uppercase ${
                        viewAppointment.symptom.urgencyLevel === "emergency"
                          ? "bg-rose-100 text-rose-800"
                          : viewAppointment.symptom.urgencyLevel === "high"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-teal-100 text-teal-800"
                      }`}>
                        {viewAppointment.symptom.urgencyLevel}
                      </span>
                    </div>
                    <div>
                      <p className="text-teal-800 font-medium">Chief Concern</p>
                      <p className="text-slate-700 mt-1">{viewAppointment.symptom.chiefComplaint || "N/A"}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Post-Visit Clinical Summary & Regimen */}
              {viewAppointment.status === "completed" && (
                <div className="space-y-6 border-t pt-6">
                  <div className="flex items-center gap-2 text-emerald-800">
                    <Stethoscope className="h-5 w-5" />
                    <h4 className="font-bold text-sm">Post-Visit Diagnosis & Medical Regimen</h4>
                  </div>

                  {/* Doctor's Original Clinical Notes */}
                  <div className="space-y-2 text-xs">
                    <h5 className="font-bold text-slate-700">Doctor's Original Notes</h5>
                    <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl text-slate-700 leading-relaxed font-mono whitespace-pre-line">
                      {viewAppointment.prescription?.clinicalNotes}
                    </div>
                  </div>

                  {/* AI-Synthesized Treatment Summary */}
                  {viewAppointment.aiPostVisitSummary ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="space-y-4"
                    >
                      <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-xl space-y-2 text-xs">
                        <h5 className="font-bold text-indigo-950 flex items-center gap-1.5">
                          <Sparkles className="h-4 w-4 text-indigo-600" /> AI Patient-Friendly Guide
                        </h5>
                        <p className="text-slate-700 leading-relaxed">
                          {viewAppointment.aiPostVisitSummary.patientFriendlySummary}
                        </p>
                      </div>

                      {/* Medication Schedule Checklists */}
                      {viewAppointment.prescription?.medications && viewAppointment.prescription.medications.length > 0 && (
                        <div className="space-y-2.5 text-xs">
                          <h5 className="font-bold text-slate-700 flex items-center gap-1.5">
                            <ListTodo className="h-4 w-4 text-emerald-500" /> Prescribed Medications & Daily Intake
                          </h5>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {viewAppointment.prescription.medications.map((med) => (
                              <div key={med.id} className="p-3 bg-white border border-slate-200 rounded-xl flex flex-col justify-between">
                                <div>
                                  <div className="flex justify-between items-start">
                                    <h6 className="font-bold text-slate-900">{med.name}</h6>
                                    <span className="px-2 py-0.5 bg-slate-100 rounded text-[9px] font-semibold text-slate-600">{med.dosage}</span>
                                  </div>
                                  <p className="text-slate-500 text-[11px] mt-1">Frequency: {med.frequency}</p>
                                  <p className="text-slate-500 text-[11px]">Duration: {med.duration}</p>
                                  {med.instructions && <p className="text-slate-600 text-[11px] bg-slate-50 p-1.5 rounded mt-2 border border-slate-100">Inst: {med.instructions}</p>}
                                </div>
                                <div className="text-[10px] text-slate-400 mt-2 border-t pt-2">
                                  Term: {med.startDate} to {med.endDate}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Clinical Precautions */}
                      {viewAppointment.aiPostVisitSummary.precautions && (
                        <div className="space-y-2 text-xs">
                          <h5 className="font-bold text-slate-700">Important Warnings & Precautions</h5>
                          <ul className="list-disc list-inside space-y-1 text-slate-600 bg-rose-50/30 p-3 rounded-xl border border-rose-100/50">
                            {Array.isArray(viewAppointment.aiPostVisitSummary.precautions) ? (
                              viewAppointment.aiPostVisitSummary.precautions.map((p: string, i: number) => (
                                <li key={i}>{p}</li>
                              ))
                            ) : (
                              <li>{String(viewAppointment.aiPostVisitSummary.precautions)}</li>
                            )}
                          </ul>
                        </div>
                      )}

                      {/* Follow-up advice */}
                      {viewAppointment.aiPostVisitSummary.followUpAdvice && (
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-150 text-xs">
                          <h5 className="font-bold text-slate-700 mb-1">Follow-up Clinical Advice</h5>
                          <p className="text-slate-600 leading-relaxed">{viewAppointment.aiPostVisitSummary.followUpAdvice}</p>
                        </div>
                      )}
                    </motion.div>
                  ) : (
                    <div className="p-4 bg-slate-50 text-slate-500 text-xs text-center rounded-xl border border-dashed flex items-center justify-center gap-2">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      AI clinical summary conversion is running in the background. It will populate in a few moments.
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-100 shadow-sm text-slate-400">
              <HeartPulse className="h-16 w-16 mx-auto mb-4 text-slate-300 animate-pulse" />
              <h4 className="font-semibold text-slate-700">No Consultation Selected</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Select any scheduled or completed consultation from your list to review details, logs, pre-visit checks, or AI prescriptions summary.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
