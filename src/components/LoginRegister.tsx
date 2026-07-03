import React, { useState } from "react";
import { motion } from "motion/react";
import { LogIn, UserPlus, Shield, HeartPulse, Stethoscope, Mail, Lock, Phone, User as UserIcon, Calendar, Info, Activity } from "lucide-react";
import { googleSignIn } from "../lib/googleAuth.ts";

interface LoginRegisterProps {
  onLoginSuccess: (token: string, user: any) => void;
}

export default function LoginRegister({ onLoginSuccess }: LoginRegisterProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"patient" | "doctor" | "admin">("patient");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");

  // Patient profile fields
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("male");
  const [bloodGroup, setBloodGroup] = useState("O+");
  const [emergencyContact, setEmergencyContact] = useState("");

  // Doctor profile fields
  const [specialization, setSpecialization] = useState("");
  const [slotDuration, setSlotDuration] = useState(30);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Demo account quick fillers
  const handleQuickFill = (type: "patient" | "doctor" | "admin") => {
    if (type === "patient") {
      setEmail("patient@clinic.com");
      setPassword("patient123");
    } else if (type === "doctor") {
      setEmail("doctor@clinic.com");
      setPassword("doctor123");
    } else if (type === "admin") {
      setEmail("admin@clinic.com");
      setPassword("admin123");
    }
    setError("");
  };

  const handleGoogleLogin = async () => {
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const result = await googleSignIn();
      if (!result) {
        throw new Error("Failed to authenticate with Google.");
      }

      const response = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: result.user.email,
          firstName: result.user.displayName ? result.user.displayName.split(" ")[0] : "",
          lastName: result.user.displayName ? result.user.displayName.split(" ").slice(1).join(" ") : "",
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Authentication failed on clinic backend.");
      }

      localStorage.setItem("token", data.accessToken);
      onLoginSuccess(data.accessToken, data.user);
    } catch (err: any) {
      console.error("Google Auth Error:", err);
      setError(err?.message || "Google authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const url = isLogin ? "/api/auth/login" : "/api/auth/register";
    const body = isLogin
      ? { email, password }
      : {
          email,
          password,
          role,
          firstName,
          lastName,
          phone,
          dateOfBirth,
          gender,
          bloodGroup,
          emergencyContact,
          specialization,
          slotDuration,
        };

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Authentication failed.");
      }

      if (isLogin) {
        localStorage.setItem("token", data.accessToken);
        onLoginSuccess(data.accessToken, data.user);
      } else {
        setSuccess("Registration successful! You can now log in.");
        setIsLogin(true);
        // Do not reset email so user can just log in
        setPassword("");
      }
    } catch (err: any) {
      setError(err?.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row min-h-[85vh] rounded-2xl bg-white shadow-xl overflow-hidden border border-slate-100">
      {/* Visual Left Sidebar */}
      <div className="md:w-5/12 bg-slate-900 text-white p-12 flex flex-col justify-between relative overflow-hidden">
        {/* Subtle background decoration */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl"></div>

        <div className="relative z-10">
          <div className="flex items-center gap-3 text-teal-400 mb-8">
            <Activity className="h-8 w-8 animate-pulse" />
            <span className="font-sans font-bold text-lg tracking-wider uppercase">AURA CLINIC</span>
          </div>
          <h2 className="font-sans font-medium text-4xl tracking-tight leading-tight mb-4">
            AI-Driven Clinical Scheduling & Care
          </h2>
          <p className="text-slate-400 font-sans font-normal text-sm leading-relaxed mb-6">
            Connecting clinicians and patients with real-time slot optimization, auto-leaves conflict-resolution, and Gemini-synthesized symptom analysis.
          </p>
        </div>

        <div className="space-y-6 relative z-10 border-t border-slate-800 pt-6">
          <div className="flex gap-4">
            <div className="p-2 bg-teal-500/10 rounded-lg text-teal-400 shrink-0">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-medium text-sm">For Clinicians</h4>
              <p className="text-xs text-slate-400">Review AI pre-visit insights, auto-cancel overlapping schedules gracefully on leaves, and draft summaries with Gemini.</p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400 shrink-0">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-medium text-sm">For Patients</h4>
              <p className="text-xs text-slate-400">Lock slots, receive automated notifications, and view patient-friendly treatment instructions.</p>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500 pt-6">
          Authorized medical network. Secure, encrypted data management.
        </div>
      </div>

      {/* Right Side Form */}
      <div className="flex-1 p-12 flex flex-col justify-center">
        <div className="max-w-xl mx-auto w-full">
          <div className="mb-8">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-sans font-medium text-2xl text-slate-900">
                {isLogin ? "Welcome Back" : "Create Account"}
              </h3>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQuickFill("patient")}
                  className="px-2 py-1 text-[11px] font-mono font-medium rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition"
                >
                  Fill Patient
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill("doctor")}
                  className="px-2 py-1 text-[11px] font-mono font-medium rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition"
                >
                  Fill Doctor
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill("admin")}
                  className="px-2 py-1 text-[11px] font-mono font-medium rounded bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 transition"
                >
                  Fill Admin
                </button>
              </div>
            </div>
            <p className="text-slate-500 text-sm">
              {isLogin ? "Please sign in to access your portal." : "Join our network to manage your healthcare journey."}
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-4 rounded-xl bg-rose-50 text-rose-700 text-xs flex items-start gap-3 border border-rose-100"
            >
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </motion.div>
          )}

          {success && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-4 rounded-xl bg-teal-50 text-teal-800 text-xs flex items-start gap-3 border border-teal-100"
            >
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">First Name *</label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Jane"
                      className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Last Name *</label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Doe"
                      className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address *</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Password *</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                />
              </div>
            </div>

            {!isLogin && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Phone Number</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="(555) 000-0000"
                        className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Registering As</label>
                    <div className="flex gap-2 p-1 bg-slate-50 border border-slate-150 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setRole("patient")}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition ${
                          role === "patient" ? "bg-white text-teal-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Patient
                      </button>
                      <button
                        type="button"
                        onClick={() => setRole("doctor")}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition ${
                          role === "doctor" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Doctor
                      </button>
                      <button
                        type="button"
                        onClick={() => setRole("admin")}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition ${
                          role === "admin" ? "bg-white text-amber-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Admin
                      </button>
                    </div>
                  </div>
                </div>

                {role === "patient" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-slate-50 border border-slate-100 rounded-xl space-y-3"
                  >
                    <h4 className="text-xs font-semibold text-slate-800 flex items-center gap-2">
                      <HeartPulse className="h-4 w-4 text-teal-500" /> Patient Demographics
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-medium text-slate-600 mb-1">Date of Birth *</label>
                        <input
                          type="date"
                          required
                          value={dateOfBirth}
                          onChange={(e) => setDateOfBirth(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-medium text-slate-600 mb-1">Gender *</label>
                        <select
                          required
                          value={gender}
                          onChange={(e) => setGender(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition bg-white"
                        >
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-medium text-slate-600 mb-1">Blood Group</label>
                        <select
                          value={bloodGroup}
                          onChange={(e) => setBloodGroup(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition bg-white"
                        >
                          <option value="A+">A+</option>
                          <option value="A-">A-</option>
                          <option value="B+">B+</option>
                          <option value="B-">B-</option>
                          <option value="O+">O+</option>
                          <option value="O-">O-</option>
                          <option value="AB+">AB+</option>
                          <option value="AB-">AB-</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-medium text-slate-600 mb-1">Emergency Contact *</label>
                        <input
                          type="text"
                          required
                          value={emergencyContact}
                          onChange={(e) => setEmergencyContact(e.target.value)}
                          placeholder="Contact Name & Phone"
                          className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition bg-white"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}

                {role === "doctor" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl space-y-3"
                  >
                    <h4 className="text-xs font-semibold text-indigo-900 flex items-center gap-2">
                      <Stethoscope className="h-4 w-4 text-indigo-500" /> Clinician Information
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-medium text-indigo-900 mb-1">Specialization *</label>
                        <input
                          type="text"
                          required
                          value={specialization}
                          onChange={(e) => setSpecialization(e.target.value)}
                          placeholder="Cardiologist, Pedatrician"
                          className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-medium text-indigo-900 mb-1">Slot Duration (Minutes) *</label>
                        <input
                          type="number"
                          required
                          min={15}
                          max={120}
                          value={slotDuration}
                          onChange={(e) => setSlotDuration(Number(e.target.value))}
                          placeholder="30"
                          className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition bg-white"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-2.5 rounded-xl font-medium text-sm text-white transition flex justify-center items-center gap-2 ${
                isLogin ? "bg-slate-900 hover:bg-slate-800" : "bg-teal-600 hover:bg-teal-700"
              } disabled:opacity-50`}
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  {isLogin ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  {isLogin ? "Sign In" : "Register and Create Profile"}
                </>
              )}
            </button>

            {/* Google Authentication Separator */}
            <div className="relative my-6 flex items-center justify-center">
              <span className="absolute inset-x-0 h-[1px] bg-slate-200"></span>
              <span className="relative bg-white px-3 text-xs text-slate-400 font-sans uppercase tracking-wider">or continue with</span>
            </div>

            {/* Seamless Google Auth Button */}
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full py-2.5 border border-slate-200 rounded-xl font-medium text-xs text-slate-700 hover:bg-slate-50 transition flex justify-center items-center gap-2"
            >
              <Mail className="h-4 w-4 text-teal-500" />
              <span>{isLogin ? "Sign in with Google" : "Sign up with Google"}</span>
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => {
                setIsLogin(!isLogin);
                setError("");
                setSuccess("");
              }}
              className="text-xs font-medium text-teal-600 hover:text-teal-700 transition"
            >
              {isLogin ? "Don't have an account? Sign up here" : "Already have an account? Sign in instead"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
