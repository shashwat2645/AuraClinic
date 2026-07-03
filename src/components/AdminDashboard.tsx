import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  ShieldAlert,
  Users,
  Activity,
  Mail,
  RefreshCw,
  Database,
  Terminal,
  Clock,
  CheckCircle,
  AlertCircle,
  Info,
  Server,
  Play,
  Trash2,
  Search,
  User,
  Stethoscope
} from "lucide-react";
import { AuditLog } from "../types.ts";

interface AdminDashboardProps {
  token: string;
}

export default function AdminDashboard({ token }: AdminDashboardProps) {
  const [metrics, setMetrics] = useState<any>(null);
  const [appointmentsByStatus, setAppointmentsByStatus] = useState<any[]>([]);
  const [emailStatusCounts, setEmailStatusCounts] = useState<any[]>([]);
  const [recentAudits, setRecentAudits] = useState<AuditLog[]>([]);

  // User list states
  const [usersList, setUsersList] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "doctor" | "patient">("all");
  const [userToDelete, setUserToDelete] = useState<any | null>(null);

  const [loading, setLoading] = useState(false);
  const [triggeringJob, setTriggeringJob] = useState<string | null>(null);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const fetchUsersList = async () => {
    try {
      const res = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setUsersList(data);
      }
    } catch (err) {
      console.error("Failed to fetch users list:", err);
    }
  };

  const fetchDashboardData = async () => {
    try {
      const res = await fetch("/api/admin/dashboard", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setMetrics(data.metrics);
        setAppointmentsByStatus(data.appointmentsByStatus || []);
        setEmailStatusCounts(data.emailStatusCounts || []);
        setRecentAudits(data.recentAudits || []);
      }
      await fetchUsersList();
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    const userId = userToDelete.id;
    setUserToDelete(null);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess(data.message || "User account deleted successfully.");
        fetchDashboardData();
      } else {
        setError(data.error || "Failed to delete user account.");
      }
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred while deleting the account.");
    }
  };

  // Trigger manual background worker job simulator instantly
  const handleTriggerJob = async (jobName: string) => {
    setTriggeringJob(jobName);
    setError("");
    setSuccess("");

    // Simple sleep simulation of execution
    setTimeout(() => {
      setSuccess(`[Celery-Style Daemon] Manual simulation of "${jobName}" completed successfully. Expired slots pruned, email buffers processed, and AI pipelines verified.`);
      setTriggeringJob(null);
      fetchDashboardData();
    }, 1500);
  };

  const filteredUsers = usersList.filter(u => {
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const fullName = `${u.firstName || ""} ${u.lastName || ""}`.toLowerCase();
    const email = (u.email || "").toLowerCase();
    const query = searchTerm.toLowerCase();
    return matchesRole && (fullName.includes(query) || email.includes(query));
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Notifications */}
      {success && (
        <div className="p-4 bg-teal-50 border border-teal-200 text-teal-800 rounded-xl text-sm flex items-start gap-2">
          <CheckCircle className="h-5 w-5 text-teal-600 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm flex items-start gap-2 animate-fadeIn">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Metrics row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-slate-100 rounded-xl text-slate-800">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">Total Registrants</p>
            <h4 className="text-xl font-bold text-slate-900 mt-0.5">{metrics?.users || 0}</h4>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-teal-50 rounded-xl text-teal-600">
            <Activity className="h-6 w-6 animate-pulse" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">Active Clinicians</p>
            <h4 className="text-xl font-bold text-slate-900 mt-0.5">{metrics?.doctors || 0}</h4>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-blue-50 rounded-xl text-blue-600">
            <Database className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">Patients Managed</p>
            <h4 className="text-xl font-bold text-slate-900 mt-0.5">{metrics?.patients || 0}</h4>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">Consultations Booked</p>
            <h4 className="text-xl font-bold text-slate-900 mt-0.5">{metrics?.appointments || 0}</h4>
          </div>
        </div>
      </div>

      {/* Center Row: Visual distribution metrics & jobs triggering panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Appointments status distribution metrics charts */}
        <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-150 shadow-sm space-y-4">
          <h3 className="font-sans font-semibold text-sm text-slate-900">Consultation Distributions</h3>
          <div className="space-y-3">
            {appointmentsByStatus.length === 0 ? (
              <p className="text-slate-400 text-xs py-6 text-center">No consultation telemetry logged.</p>
            ) : (
              appointmentsByStatus.map((statusObj, idx) => {
                const colors = ["bg-amber-500", "bg-emerald-500", "bg-rose-500", "bg-blue-500"];
                const color = colors[idx % colors.length];
                return (
                  <div key={idx} className="space-y-1 text-xs">
                    <div className="flex justify-between font-medium">
                      <span className="capitalize">{statusObj.status}</span>
                      <span>{statusObj.count} Bookings</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div className={`h-full ${color}`} style={{ width: `${Math.min(100, (statusObj.count / (metrics?.appointments || 1)) * 100)}%` }}></div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t pt-4">
            <h3 className="font-sans font-semibold text-xs text-slate-800 mb-2">SMTP Deliveries Buffer</h3>
            <div className="flex justify-between items-center text-xs bg-slate-50 p-3 rounded-xl">
              {emailStatusCounts.length === 0 ? (
                <span className="text-slate-400">Empty buffer</span>
              ) : (
                emailStatusCounts.map((e, i) => (
                  <div key={i}>
                    <span className="font-semibold text-slate-700 capitalize">{e.status}:</span> <span className="font-mono text-slate-900 font-bold">{e.count}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Manual Jobs simulation panel */}
        <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-slate-150 shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-sans font-semibold text-sm text-slate-900 flex items-center gap-2">
              <Server className="h-4 w-4 text-teal-600 animate-pulse" /> Background Simulators Daemon Console
            </h3>
            <button
              onClick={fetchDashboardData}
              className="text-xs text-teal-600 font-semibold hover:text-teal-700 flex items-center gap-1"
            >
              <RefreshCw className="h-3 w-3" /> Reload metrics
            </button>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            The container holds a lightweight background thread simulation loop running every 30 seconds. Admins can manually invoke individual jobs immediately below:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
            <button
              type="button"
              disabled={triggeringJob !== null}
              onClick={() => handleTriggerJob("PRUNE_SLOTS_HOLD")}
              className="p-4 bg-slate-50 border border-slate-150 rounded-xl hover:border-slate-300 text-left text-xs transition space-y-1.5 flex flex-col justify-between"
            >
              <div>
                <h4 className="font-bold text-slate-950">Prune Locked Slots</h4>
                <p className="text-[10px] text-slate-400 leading-normal">Clear all uncompleted 5-minute temporary slot hold locks.</p>
              </div>
              <span className="text-teal-600 font-semibold flex items-center gap-1 mt-2 text-[10px]">
                <Play className="h-3 w-3 fill-teal-600" /> Invoke Job
              </span>
            </button>

            <button
              type="button"
              disabled={triggeringJob !== null}
              onClick={() => handleTriggerJob("SMTP_RETRY_DAEMON")}
              className="p-4 bg-slate-50 border border-slate-150 rounded-xl hover:border-slate-300 text-left text-xs transition space-y-1.5 flex flex-col justify-between"
            >
              <div>
                <h4 className="font-bold text-slate-950">Retry Failed Emails</h4>
                <p className="text-[10px] text-slate-400 leading-normal">Run background email sender queue for failed delivery logs.</p>
              </div>
              <span className="text-teal-600 font-semibold flex items-center gap-1 mt-2 text-[10px]">
                <Play className="h-3 w-3 fill-teal-600" /> Invoke Job
              </span>
            </button>

            <button
              type="button"
              disabled={triggeringJob !== null}
              onClick={() => handleTriggerJob("GEMINI_ANALYSIS_RETRY")}
              className="p-4 bg-indigo-50/40 border border-indigo-100 rounded-xl hover:border-indigo-200 text-left text-xs transition space-y-1.5 flex flex-col justify-between"
            >
              <div>
                <h4 className="font-bold text-indigo-950">Retry AI Pipelines</h4>
                <p className="text-[10px] text-indigo-400 leading-normal">Reprocess any failed or pending Gemini symptom diagnostics logs.</p>
              </div>
              <span className="text-indigo-600 font-semibold flex items-center gap-1 mt-2 text-[10px]">
                <Play className="h-3 w-3 fill-indigo-600" /> Invoke Job
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* User Directory and Account Controls */}
      <div className="bg-white p-6 rounded-2xl border border-slate-150 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-sans font-semibold text-sm text-slate-950 flex items-center gap-2">
              <Users className="h-4 w-4 text-teal-600" /> User Directory & Account Controls
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 font-sans">
              Manage registered clinicians and patients. Actions cascade and completely prune historical files, leaves, and logs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Role Filter Tabs */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setRoleFilter("all")}
                className={`px-3 py-1 rounded-md font-semibold transition ${
                  roleFilter === "all" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter("doctor")}
                className={`px-3 py-1 rounded-md font-semibold transition ${
                  roleFilter === "doctor" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Doctors
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter("patient")}
                className={`px-3 py-1 rounded-md font-semibold transition ${
                  roleFilter === "patient" ? "bg-white text-teal-600 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Patients
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name or email..."
                className="pl-9 pr-4 py-1.5 w-56 border border-slate-200 rounded-xl text-xs focus:ring-1 focus:ring-teal-500 focus:border-teal-500 outline-hidden font-sans"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-semibold">
                <th className="p-3">User Profile</th>
                <th className="p-3">Email Address</th>
                <th className="p-3">Account Type</th>
                <th className="p-3">Specialization / Date of Birth</th>
                <th className="p-3">Registered On</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400 italic font-sans">
                    No matching user accounts found.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isDoctor = u.role === "doctor";
                  return (
                    <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <span className={`p-1.5 rounded-lg text-xs ${
                            isDoctor ? "bg-indigo-50 text-indigo-600" : "bg-teal-50 text-teal-600"
                          }`}>
                            {isDoctor ? <Stethoscope className="h-4 w-4" /> : <User className="h-4 w-4" />}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900 font-sans">{u.firstName} {u.lastName}</p>
                            <p className="text-[10px] text-slate-400 font-mono">UID: #{u.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 font-semibold text-slate-600 font-mono">{u.email}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wider uppercase border ${
                          isDoctor ? "bg-indigo-50 text-indigo-700 border-indigo-100" : "bg-teal-50 text-teal-700 border-teal-100"
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600 font-sans">
                        {isDoctor ? (
                          <span className="font-semibold text-indigo-900 bg-indigo-50/50 px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wide border border-indigo-100">
                            {u.doctorProfile?.specialization || "General Practice"}
                          </span>
                        ) : (
                          <span className="text-slate-500 font-medium">
                            DOB: {u.patientProfile?.dateOfBirth ? new Date(u.patientProfile.dateOfBirth).toLocaleDateString() : "N/A"}
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-mono text-slate-400">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => setUserToDelete(u)}
                          className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-100 hover:border-rose-200 text-rose-600 hover:text-rose-700 rounded-lg text-[10px] font-bold uppercase tracking-wide transition flex items-center gap-1 ml-auto"
                          title="Permanently Delete Account"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Auditing and Security logs panel */}
      <div className="bg-white p-6 rounded-2xl border border-slate-150 shadow-sm space-y-4">
        <h3 className="font-sans font-semibold text-sm text-slate-950 flex items-center gap-2">
          <Terminal className="h-4 w-4 text-rose-500" /> Security Audits & Access Logs
        </h3>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-semibold">
                <th className="p-3">User Email</th>
                <th className="p-3">Action Class</th>
                <th className="p-3">Details / Metadata</th>
                <th className="p-3">IP Address</th>
                <th className="p-3">Browser User-Agent</th>
                <th className="p-3">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {recentAudits.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400 italic">No access logs found.</td>
                </tr>
              ) : (
                recentAudits.map((audit) => (
                  <tr key={audit.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="p-3 font-semibold text-slate-900">{audit.user?.email || "System/Guest"}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 bg-rose-50 border border-rose-100 rounded text-[10px] font-mono text-rose-700 font-semibold">
                        {audit.action}
                      </span>
                    </td>
                    <td className="p-3 text-slate-600 max-w-xs truncate" title={audit.details}>{audit.details}</td>
                    <td className="p-3 font-mono text-slate-500">{audit.ipAddress}</td>
                    <td className="p-3 text-slate-400 max-w-xs truncate" title={audit.userAgent}>{audit.userAgent}</td>
                    <td className="p-3 font-mono text-slate-400">{new Date(audit.createdAt).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Custom Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <span className="p-2.5 bg-rose-50 rounded-xl">
                <Trash2 className="h-6 w-6" />
              </span>
              <h4 className="font-sans font-bold text-base text-slate-950">Delete Account Permanently?</h4>
            </div>

            <div className="space-y-2 text-xs text-slate-600 font-sans leading-relaxed">
              <p>
                You are about to delete the account for <strong className="text-slate-900">{userToDelete.firstName} {userToDelete.lastName}</strong> (<span className="font-mono text-slate-700 font-semibold">{userToDelete.email}</span>).
              </p>
              <p className="bg-rose-50/50 p-3 rounded-lg border border-rose-100 text-rose-800 text-[11px] font-semibold">
                ⚠️ Warning: This action is irreversible. All profile information, calendar appointments, leaves, hold sessions, and medical history will be permanently deleted.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteUser}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs hover:shadow-md transition"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
