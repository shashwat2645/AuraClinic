import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  HeartPulse,
  Activity,
  LogOut,
  User,
  Shield,
  Stethoscope,
  Sparkles,
  Info
} from "lucide-react";
import LoginRegister from "./components/LoginRegister.tsx";
import PatientDashboard from "./components/PatientDashboard.tsx";
import DoctorDashboard from "./components/DoctorDashboard.tsx";
import AdminDashboard from "./components/AdminDashboard.tsx";

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // For Admin simulation: let them view patient or doctor panels too
  const [adminViewOverride, setAdminViewOverride] = useState<"admin" | "doctor" | "patient" | null>(null);

  // Verify token on load
  useEffect(() => {
    const loadUser = async () => {
      const storedToken = localStorage.getItem("token");
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${storedToken}` },
        });
        const data = await res.json();
        if (res.ok) {
          setUser(data.user);
          setToken(storedToken);
        } else {
          // Token expired or invalid
          localStorage.removeItem("token");
          setToken(null);
        }
      } catch (err) {
        console.error("Failed to restore session:", err);
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, [token]);

  const handleLoginSuccess = (accessToken: string, loggedUser: any) => {
    setToken(accessToken);
    setUser(loggedUser);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setAdminViewOverride(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center font-sans">
        <Activity className="h-10 w-10 text-teal-600 animate-pulse mb-4" />
        <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Aura Clinical System loading...</p>
      </div>
    );
  }

  const activeRole = adminViewOverride || user?.role;

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 antialiased flex flex-col justify-between">
      
      {/* 1. Header Navigation Rail */}
      <header className="bg-white border-b border-slate-100 shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2.5 text-teal-600">
            <Activity className="h-6 w-6 animate-pulse" />
            <span className="font-sans font-bold text-md tracking-wider uppercase text-slate-900">AURA CLINIC</span>
            <span className="text-[10px] font-mono font-bold bg-slate-100 px-1.5 py-0.5 rounded text-slate-500 uppercase">
              V1.4.2-PRO
            </span>
          </div>

          <AnimatePresence mode="wait">
            {user && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex items-center gap-6 text-xs"
              >
                {/* Admin overrides controls */}
                {user.role === "admin" && (
                  <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
                    <span className="px-2 text-[10px] font-bold text-slate-400 uppercase">View:</span>
                    <button
                      onClick={() => setAdminViewOverride("admin")}
                      className={`px-2.5 py-1 rounded-md font-semibold transition ${
                        activeRole === "admin" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      Admin
                    </button>
                    <button
                      onClick={() => setAdminViewOverride("doctor")}
                      className={`px-2.5 py-1 rounded-md font-semibold transition ${
                        activeRole === "doctor" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      Doctor
                    </button>
                    <button
                      onClick={() => setAdminViewOverride("patient")}
                      className={`px-2.5 py-1 rounded-md font-semibold transition ${
                        activeRole === "patient" ? "bg-white text-teal-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      Patient
                    </button>
                  </div>
                )}

                {/* Profile Display */}
                <div className="flex items-center gap-2.5 bg-slate-50 px-4 py-2 rounded-xl border border-slate-150">
                  <span className={`p-1 rounded-md shrink-0 ${
                    user.role === "admin"
                      ? "bg-rose-100 text-rose-700"
                      : user.role === "doctor"
                      ? "bg-indigo-100 text-indigo-700"
                      : "bg-teal-100 text-teal-700"
                  }`}>
                    {user.role === "admin" ? <Shield className="h-4 w-4" /> : user.role === "doctor" ? <Stethoscope className="h-4 w-4" /> : <User className="h-4 w-4" />}
                  </span>
                  <div>
                    <h5 className="font-bold text-slate-900 leading-none">
                      {user.firstName} {user.lastName}
                    </h5>
                    <p className="text-[10px] text-slate-400 uppercase font-bold mt-0.5">
                      {user.role} Portal
                    </p>
                  </div>
                </div>

                {/* Log out */}
                <button
                  onClick={handleLogout}
                  className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition flex items-center gap-1.5"
                  title="Sign Out"
                >
                  <LogOut className="h-4.5 w-4.5" />
                  <span className="font-medium hidden md:inline">Sign Out</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* 2. Primary Page Main Content Frame */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8">
        <AnimatePresence mode="wait">
          {!token || !user ? (
            <motion.div
              key="auth-view"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
            >
              <LoginRegister onLoginSuccess={handleLoginSuccess} />
            </motion.div>
          ) : (
            <motion.div
              key="portal-view"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              {activeRole === "patient" && (
                <PatientDashboard token={token} />
              )}
              {activeRole === "doctor" && (
                <DoctorDashboard token={token} />
              )}
              {activeRole === "admin" && (
                <AdminDashboard token={token} />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* 3. Aesthetic Clinical Footer */}
      <footer className="bg-white border-t border-slate-100 py-6 text-xs text-slate-400 text-center">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <p>© {new Date().getFullYear()} Aura Clinic Healthcare Network. HIPAA & GDPR Compliant Medical Portal.</p>
          <div className="flex gap-4 font-medium">
            <span className="flex items-center gap-1 text-teal-600">
              <Sparkles className="h-3.5 w-3.5" /> Gemini Clinical Assistant Active
            </span>
            <span className="text-slate-300">|</span>
            <span className="flex items-center gap-1 text-slate-500">
              <Shield className="h-3.5 w-3.5" /> Encrypted SQL Core Storage
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
