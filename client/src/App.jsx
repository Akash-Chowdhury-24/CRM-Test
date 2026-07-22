import React, { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { api, setToken, getToken } from "./api.js";
import {
  LoginScreen, SetupScreen, Sidebar, DashboardView, LeadsView, UsersView,
  DiscPlaybookView, AutomationRulesView, LeadFormModal, UserFormModal, ChangePasswordModal,
} from "./components.jsx";

export default function App() {
  const [phase, setPhase] = useState("boot"); // boot | setup | login | app
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [leads, setLeads] = useState([]);
  const [view, setView] = useState("dashboard");
  const [loginError, setLoginError] = useState("");
  const [setupError, setSetupError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const [editingLead, setEditingLead] = useState(undefined);
  const [editingUser, setEditingUser] = useState(undefined);
  const [showPwModal, setShowPwModal] = useState(false);

  function flash(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  async function loadWorkspaceData(user) {
    try {
      const leadsRes = await api.listLeads();
      setLeads(leadsRes.leads);
      if (user.role === "admin") setUsers((await api.listUsers()).users);
      else if (user.role === "sales_head") setUsers((await api.listAssignableUsers()).users);
      else setUsers([]);
    } catch (e) {
      flash(e.message);
    }
  }

  useEffect(() => {
    (async () => {
      if (getToken()) {
        try {
          const { user } = await api.me();
          setCurrentUser(user);
          await loadWorkspaceData(user);
          setPhase("app");
          return;
        } catch {
          setToken(null);
        }
      }
      try {
        const { needsSetup } = await api.setupStatus();
        setPhase(needsSetup ? "setup" : "login");
      } catch {
        setPhase("login");
      }
    })();
  }, []);

  async function handleCreateAdmin(form) {
    setSetupError("");
    if (!form.name.trim() || !form.username.trim()) return setSetupError("Name and username are required.");
    if (form.password.length < 6) return setSetupError("Password must be at least 6 characters.");
    if (form.password !== form.confirm) return setSetupError("Passwords don't match.");
    setBusy(true);
    try {
      const { token, user } = await api.setup({ name: form.name, username: form.username, password: form.password });
      setToken(token);
      setCurrentUser(user);
      await loadWorkspaceData(user);
      setPhase("app");
    } catch (e) {
      setSetupError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin(username, password) {
    setLoginError("");
    if (!username || !password) return setLoginError("Enter your username and password.");
    setBusy(true);
    try {
      const { token, user } = await api.login({ username, password });
      setToken(token);
      setCurrentUser(user);
      await loadWorkspaceData(user);
      setPhase("app");
    } catch (e) {
      setLoginError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function handleLogout() {
    setToken(null);
    setCurrentUser(null);
    setUsers([]);
    setLeads([]);
    setView("dashboard");
    setPhase("login");
  }

  async function handleChangePassword(currentPassword, newPassword) {
    await api.changePassword({ currentPassword, newPassword });
    setShowPwModal(false);
    flash("Password updated.");
  }

  async function handleSaveLead(form) {
    try {
      if (form.id) await api.updateLead(form.id, form);
      else await api.createLead(form);
      setEditingLead(undefined);
      await loadWorkspaceData(currentUser);
      flash("Lead saved.");
    } catch (e) {
      flash(e.message);
    }
  }
  async function handleDeleteLead(lead) {
    if (!confirm(`Delete ${lead.company || "this lead"}? This can't be undone.`)) return;
    try {
      await api.deleteLead(lead.id);
      await loadWorkspaceData(currentUser);
      flash("Lead deleted.");
    } catch (e) {
      flash(e.message);
    }
  }

  async function handleSaveUser(form) {
    try {
      if (editingUser) await api.updateUser(editingUser.username, form);
      else await api.createUser(form);
      setEditingUser(undefined);
      await loadWorkspaceData(currentUser);
      flash("User saved.");
    } catch (e) {
      flash(e.message);
    }
  }
  async function handleToggleActive(user) {
    try {
      await api.toggleUserActive(user.username);
      await loadWorkspaceData(currentUser);
    } catch (e) {
      flash(e.message);
    }
  }

  if (phase === "boot") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy">
        <Loader2 size={22} className="animate-spin text-white/60" />
      </div>
    );
  }
  if (phase === "setup") return <SetupScreen onCreate={handleCreateAdmin} busy={busy} error={setupError} />;
  if (phase === "login") return <LoginScreen onLogin={handleLogin} error={loginError} busy={busy} />;

  return (
    <div className="flex min-h-screen bg-app">
      <Sidebar view={view} setView={setView} currentUser={currentUser} onLogout={handleLogout} onChangePassword={() => setShowPwModal(true)} />
      <main className="flex-1 overflow-y-auto p-6 lg:p-8">
        {view === "dashboard" && <DashboardView leads={leads} currentUser={currentUser} />}
        {view === "leads" && (
          <LeadsView leads={leads} users={users} currentUser={currentUser}
            onEdit={(l) => setEditingLead(l)} onNew={() => setEditingLead(null)} onDelete={handleDeleteLead} />
        )}
        {view === "users" && currentUser.role === "admin" && (
          <UsersView users={users} onEdit={(u) => setEditingUser(u)} onNew={() => setEditingUser(null)} onToggleActive={handleToggleActive} />
        )}
        {view === "disc" && <DiscPlaybookView />}
        {view === "automation" && <AutomationRulesView />}
      </main>

      {editingLead !== undefined && (
        <LeadFormModal lead={editingLead} users={users} currentUser={currentUser} onClose={() => setEditingLead(undefined)} onSave={handleSaveLead} />
      )}
      {editingUser !== undefined && (
        <UserFormModal user={editingUser} onClose={() => setEditingUser(undefined)} onSave={handleSaveUser} />
      )}
      {showPwModal && <ChangePasswordModal onClose={() => setShowPwModal(false)} onSave={handleChangePassword} />}

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
