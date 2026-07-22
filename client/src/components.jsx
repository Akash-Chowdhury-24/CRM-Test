import React, { useState, useMemo } from "react";
import {
  LayoutDashboard, Users as UsersIcon, Target, BookOpenCheck, ShieldCheck,
  LogOut, Plus, Search, X, Pencil, Trash2, Eye, EyeOff, AlertTriangle,
  Flame, Sun, Snowflake, CircleSlash, KeyRound, ChevronDown,
  Loader2, Check, Ban, RotateCcw,
} from "lucide-react";
import { computeLead, DISC_META, TEMP_META, SCORE_FIELDS } from "./scoring.js";

/* ------------------------------------------------------------------ */
/* Constants                                                            */
/* ------------------------------------------------------------------ */

export const LEAD_STAGES = ["Suspect", "Prospect", "Qualified", "Discovery Call", "Proposal", "Negotiation", "Won", "Lost", "Strategic Partner"];
export const STATUS_OPTIONS = ["Active", "Won", "Lost", "Pending"];
export const DISC_PLAYBOOK = [
  { type: "Red", traits: "Fast & dominant", strategy: "Talk ROI and execution speed", avoid: "Long explanations" },
  { type: "Blue", traits: "Analytical", strategy: "Provide data & systems", avoid: "Vague communication" },
  { type: "Green", traits: "Relationship-focused", strategy: "Build trust first", avoid: "Pressure tactics" },
  { type: "Yellow", traits: "Visionary & social", strategy: "Talk growth and future", avoid: "Dry technical talk" },
];
export const AUTOMATION_RULES = [
  "HOT leads require Sales Head review.",
  "Blue leads should receive detailed documentation first.",
  "Red leads should receive concise communication.",
  "Green leads need relationship-first follow-up.",
  "Yellow leads respond to energy and excitement.",
  "No budget clarity = No proposal.",
];
export const ROLE_META = {
  admin: { label: "Admin", color: "#5B4FE9", bg: "#EEF2FF" },
  sales_head: { label: "Sales Head", color: "#0F766E", bg: "#F0FDFA" },
  bdm: { label: "BDM", color: "#9333EA", bg: "#FAF5FF" },
};

export function fmtMoney(n) {
  const v = Number(n) || 0;
  return "$" + v.toLocaleString("en-US");
}
export function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
export function emptyLead(currentUser) {
  return {
    company: "", contact: "", industry: "", source: "",
    assignedBdm: currentUser.role === "bdm" ? currentUser.username : "",
    leadStage: "Suspect", date: todayStr(), nextFollowUp: "",
    fastReplies: "No", needsDetails: "No", relationshipDriven: "No", visionFocused: "No",
    decisionAccess: 0, urgency: 0, budget: 0, serviceFit: 0, communicationQuality: 0, longTermPotential: 0, networkValue: 0,
    dealValue: "", status: "Active", remarks: "",
  };
}

/* ------------------------------------------------------------------ */
/* UI primitives                                                        */
/* ------------------------------------------------------------------ */

export function Badge({ color, bg, children, icon: Icon }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ color, backgroundColor: bg }}>
      {Icon && <Icon size={12} strokeWidth={2.5} />}
      {children}
    </span>
  );
}
export function Field({ label, children, required }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}{required && <span className="text-rose-500"> *</span>}
      </span>
      {children}
    </label>
  );
}
export const inputCls = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20";
export function TextInput(props) {
  return <input {...props} className={inputCls + " " + (props.className || "")} />;
}
export function Select({ children, className = "", ...props }) {
  return (
    <div className={"relative " + className}>
      <select {...props} className={inputCls + " appearance-none pr-8"}>
        {children}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
    </div>
  );
}
export function Button({ variant = "primary", className = "", children, ...props }) {
  const base = "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
  const variants = {
    primary: "bg-brand text-white hover:bg-brand-hover",
    ghost: "bg-transparent text-slate-600 hover:bg-slate-100",
    danger: "bg-rose-50 text-rose-600 hover:bg-rose-100",
    outline: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
  };
  return (
    <button {...props} className={base + " " + variants[variant] + " " + className}>
      {children}
    </button>
  );
}
export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className={"max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl " + (wide ? "max-w-3xl" : "max-w-md")}>
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <h3 className="font-sora text-base font-bold text-slate-900">{title}</h3>
          <button onClick={onClose} className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
function ErrorNote({ children }) {
  if (!children) return null;
  return (
    <div className="flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
      <AlertTriangle size={13} /> {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Auth screens                                                         */
/* ------------------------------------------------------------------ */

function Shell({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-9 gap-[3px]">
            <div className="w-[3px] rounded-full bg-rose-600" />
            <div className="w-[3px] rounded-full bg-blue-600" />
            <div className="w-[3px] rounded-full bg-emerald-600" />
            <div className="w-[3px] rounded-full bg-amber-600" />
          </div>
          <div>
            <div className="font-sora text-lg font-bold leading-none text-white">Web Prism Dynamics</div>
            <div className="text-xs font-medium text-slate-400">Lead Intelligence CRM</div>
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white p-6 shadow-2xl">{children}</div>
      </div>
    </div>
  );
}

export function LoginScreen({ onLogin, error, busy }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  return (
    <Shell>
      <h2 className="font-sora mb-1 text-lg font-bold text-slate-900">Sign in</h2>
      <p className="mb-5 text-sm text-slate-500">Use the account your admin set up for you.</p>
      <div className="space-y-3">
        <Field label="Username"><TextInput value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. suvojit" /></Field>
        <Field label="Password">
          <div className="relative">
            <TextInput type={showPw ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onLogin(username, password)} placeholder="••••••••" className="pr-9" />
            <button onClick={() => setShowPw((s) => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <Button className="w-full" disabled={busy} onClick={() => onLogin(username, password)}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : null} Sign in
        </Button>
        <p className="pt-1 text-center text-xs text-slate-400">No account? Ask your admin to add you under Users.</p>
      </div>
    </Shell>
  );
}

export function SetupScreen({ onCreate, busy, error }) {
  const [form, setForm] = useState({ name: "", username: "", password: "", confirm: "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <Shell>
      <h2 className="font-sora mb-1 text-lg font-bold text-slate-900">Set up your admin account</h2>
      <p className="mb-5 text-sm text-slate-500">One-time setup. This account can create every other login.</p>
      <div className="space-y-3">
        <Field label="Full name"><TextInput value={form.name} onChange={set("name")} placeholder="e.g. Your name" /></Field>
        <Field label="Username"><TextInput value={form.username} onChange={set("username")} placeholder="e.g. ceo" /></Field>
        <Field label="Password"><TextInput type="password" value={form.password} onChange={set("password")} placeholder="At least 6 characters" /></Field>
        <Field label="Confirm password"><TextInput type="password" value={form.confirm} onChange={set("confirm")} /></Field>
        <ErrorNote>{error}</ErrorNote>
        <Button className="w-full" disabled={busy} onClick={() => onCreate(form)}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />} Create admin account
        </Button>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                              */
/* ------------------------------------------------------------------ */

export function Sidebar({ view, setView, currentUser, onLogout, onChangePassword }) {
  const items = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "leads", label: "Leads", icon: Target },
    { id: "disc", label: "DISC Playbook", icon: BookOpenCheck },
    { id: "automation", label: "Automation Rules", icon: ShieldCheck },
  ];
  if (currentUser.role === "admin") items.push({ id: "users", label: "Users", icon: UsersIcon });
  const rm = ROLE_META[currentUser.role];
  return (
    <div className="flex h-screen w-60 shrink-0 flex-col bg-navy text-slate-300">
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="flex h-8 gap-[3px]">
          <div className="w-[3px] rounded-full bg-rose-600" /><div className="w-[3px] rounded-full bg-blue-600" />
          <div className="w-[3px] rounded-full bg-emerald-600" /><div className="w-[3px] rounded-full bg-amber-600" />
        </div>
        <div>
          <div className="font-sora text-sm font-bold leading-tight text-white">WPD CRM</div>
          <div className="text-[10px] font-medium text-slate-500">Lead Intelligence OS</div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {items.map((it) => {
          const Icon = it.icon;
          const active = view === it.id;
          return (
            <button key={it.id} onClick={() => setView(it.id)}
              className={"flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition " +
                (active ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-200")}>
              <Icon size={16} /> {it.label}
            </button>
          );
        })}
      </nav>
      <div className="border-t border-white/10 px-3 py-4">
        <div className="mb-2 flex items-center gap-2 rounded-lg px-2 py-1.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white">
            {currentUser.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-white">{currentUser.name}</div>
            <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: rm.color }}>{rm.label}</span>
          </div>
        </div>
        <button onClick={onChangePassword} className="mb-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-slate-400 hover:bg-white/5 hover:text-slate-200">
          <KeyRound size={13} /> Change password
        </button>
        <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-slate-400 hover:bg-white/5 hover:text-slate-200">
          <LogOut size={13} /> Sign out
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                            */
/* ------------------------------------------------------------------ */

function StatCard({ label, value, color }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</div>
      <div className="font-sora mt-1 text-2xl font-bold" style={{ color: color || "#0F172A" }}>{value}</div>
    </div>
  );
}

export function DashboardView({ leads, currentUser }) {
  const scoped = useMemo(() => leads.map(computeLead), [leads]);
  const counts = { HOT: 0, WARM: 0, COLD: 0, DEAD: 0 };
  scoped.forEach((l) => counts[l.temperature]++);
  const revenue = scoped.filter((l) => l.status === "Active").reduce((s, l) => s + (Number(l.dealValue) || 0), 0);
  const escalations = scoped.filter((l) => l.escalation === "YES" && l.status === "Active");
  const upcoming = scoped.filter((l) => l.nextFollowUp && l.status === "Active").sort((a, b) => a.nextFollowUp.localeCompare(b.nextFollowUp)).slice(0, 6);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-sora text-xl font-bold text-slate-900">{currentUser.role === "bdm" ? "Your Pipeline" : "Executive Dashboard"}</h1>
        <p className="text-sm text-slate-500">{currentUser.role === "bdm" ? "Leads assigned to you." : "Company-wide lead intelligence."}</p>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total Leads" value={scoped.length} />
        <StatCard label="Hot" value={counts.HOT} color={TEMP_META.HOT.color} />
        <StatCard label="Warm" value={counts.WARM} color={TEMP_META.WARM.color} />
        <StatCard label="Cold" value={counts.COLD} color={TEMP_META.COLD.color} />
        <StatCard label="Dead" value={counts.DEAD} color={TEMP_META.DEAD.color} />
        <StatCard label="Active Pipeline Value" value={fmtMoney(revenue)} color="#5B4FE9" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-800">
            <AlertTriangle size={15} className="text-rose-500" /> Needs escalation ({escalations.length})
          </h3>
          {escalations.length === 0 ? <p className="text-sm text-slate-400">Nothing needs escalation right now.</p> : (
            <ul className="space-y-2">
              {escalations.slice(0, 6).map((l) => (
                <li key={l.id} className="flex items-center justify-between rounded-lg bg-rose-50/60 px-3 py-2 text-sm">
                  <span className="font-medium text-slate-700">{l.company || "Untitled lead"}</span>
                  <Badge color={TEMP_META[l.temperature].color} bg={TEMP_META[l.temperature].bg}>{l.temperature}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-800">Upcoming follow-ups</h3>
          {upcoming.length === 0 ? <p className="text-sm text-slate-400">No follow-ups scheduled.</p> : (
            <ul className="space-y-2">
              {upcoming.map((l) => (
                <li key={l.id} className="flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-50">
                  <span className="font-medium text-slate-700">{l.company || "Untitled lead"}</span>
                  <span className="text-xs font-semibold text-slate-400">{l.nextFollowUp}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Leads                                                                */
/* ------------------------------------------------------------------ */

export function LeadsView({ leads, users, currentUser, onEdit, onNew, onDelete }) {
  const [q, setQ] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [tempFilter, setTempFilter] = useState("");
  const [bdmFilter, setBdmFilter] = useState("");

  const scoped = useMemo(() => {
    let base = leads.map(computeLead);
    if (q.trim()) {
      const s = q.toLowerCase();
      base = base.filter((l) => (l.company || "").toLowerCase().includes(s) || (l.contact || "").toLowerCase().includes(s));
    }
    if (stageFilter) base = base.filter((l) => l.leadStage === stageFilter);
    if (tempFilter) base = base.filter((l) => l.temperature === tempFilter);
    if (bdmFilter) base = base.filter((l) => l.assignedBdm === bdmFilter);
    return base.sort((a, b) => (b.id || 0) - (a.id || 0));
  }, [leads, q, stageFilter, tempFilter, bdmFilter]);

  const canDelete = currentUser.role !== "bdm";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-sora text-xl font-bold text-slate-900">Leads</h1>
          <p className="text-sm text-slate-500">{scoped.length} lead{scoped.length !== 1 ? "s" : ""}</p>
        </div>
        <Button onClick={onNew}><Plus size={15} /> New lead</Button>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
        <div className="relative min-w-[200px] flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company or contact…" className="pl-8" />
        </div>
        <Select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="w-auto">
          <option value="">All stages</option>
          {LEAD_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        <Select value={tempFilter} onChange={(e) => setTempFilter(e.target.value)} className="w-auto">
          <option value="">All temperatures</option>
          {Object.keys(TEMP_META).map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
        {currentUser.role !== "bdm" && (
          <Select value={bdmFilter} onChange={(e) => setBdmFilter(e.target.value)} className="w-auto">
            <option value="">All assignees</option>
            {users.map((u) => <option key={u.username} value={u.username}>{u.name}</option>)}
          </Select>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-semibold uppercase tracking-wide text-slate-400">
                <th className="px-4 py-3">Company</th><th className="px-4 py-3">Assigned</th><th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Temp</th><th className="px-4 py-3">Priority</th><th className="px-4 py-3">Deal Value</th>
                <th className="px-4 py-3">Follow-up</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {scoped.map((l) => {
                const tm = TEMP_META[l.temperature];
                const assignee = users.find((u) => u.username === l.assignedBdm);
                return (
                  <tr key={l.id} onClick={() => onEdit(l)}
                    className="cursor-pointer border-b border-slate-50 transition hover:bg-slate-50"
                    style={l.escalation === "YES" ? { borderLeft: "3px solid #DC2626" } : {}}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{l.company || "Untitled"}</div>
                      <div className="text-xs text-slate-400">{l.contact}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{assignee ? assignee.name : l.assignedBdm || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{l.leadStage}</td>
                    <td className="px-4 py-3"><Badge color={tm.color} bg={tm.bg}>{l.temperature}</Badge></td>
                    <td className="px-4 py-3 text-slate-600">{l.priority}</td>
                    <td className="px-4 py-3 font-medium text-slate-700">{l.dealValue ? fmtMoney(l.dealValue) : "—"}</td>
                    <td className="px-4 py-3 text-slate-500">{l.nextFollowUp || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{l.status}</td>
                    <td className="px-4 py-3 text-right">
                      {canDelete && (
                        <button onClick={(e) => { e.stopPropagation(); onDelete(l); }} className="rounded p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-500">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {scoped.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-400">No leads match. Add one to get started.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function YesNoToggle({ label, value, onChange }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
      <span className="text-sm text-slate-600">{label}</span>
      <div className="flex gap-1">
        {["Yes", "No"].map((opt) => (
          <button key={opt} onClick={() => onChange(opt)}
            className={"rounded-md px-2.5 py-1 text-xs font-semibold transition " + (value === opt ? "bg-brand text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200")}>
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
function ScoreSelect({ label, value, onChange }) {
  return (
    <div className="rounded-lg border border-slate-200 px-3 py-2">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm text-slate-600">{label}</span>
        <span className="font-sora text-sm font-bold text-brand">{value}</span>
      </div>
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((n) => (
          <button key={n} onClick={() => onChange(n)} className={"h-2 flex-1 rounded-full transition " + (n <= value ? "bg-brand" : "bg-slate-200")} />
        ))}
      </div>
    </div>
  );
}

export function LeadFormModal({ lead, users, currentUser, onClose, onSave }) {
  const [form, setForm] = useState(lead || emptyLead(currentUser));
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const computed = useMemo(() => computeLead(form), [form]);
  const discM = DISC_META[computed.discType];
  const tempM = TEMP_META[computed.temperature];
  const canAssign = currentUser.role !== "bdm";
  const [error, setError] = useState("");

  function handleSave() {
    if (!form.company.trim()) return setError("Company name is required.");
    if (!form.assignedBdm) return setError("Assign this lead to someone.");
    setError("");
    onSave(form);
  }

  return (
    <Modal title={lead ? `Edit — ${lead.company || "Lead"}` : "New lead"} onClose={onClose} wide>
      <div className="space-y-6">
        <section>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-400">Company info</h4>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Company" required><TextInput value={form.company} onChange={(e) => set("company")(e.target.value)} /></Field>
            <Field label="Contact person"><TextInput value={form.contact || ""} onChange={(e) => set("contact")(e.target.value)} /></Field>
            <Field label="Industry"><TextInput value={form.industry || ""} onChange={(e) => set("industry")(e.target.value)} /></Field>
            <Field label="Source"><TextInput value={form.source || ""} onChange={(e) => set("source")(e.target.value)} placeholder="Referral, LinkedIn, Inbound…" /></Field>
            <Field label="Assigned to" required>
              {canAssign ? (
                <Select value={form.assignedBdm} onChange={(e) => set("assignedBdm")(e.target.value)}>
                  <option value="">Select…</option>
                  {users.filter((u) => u.active).map((u) => <option key={u.username} value={u.username}>{u.name}</option>)}
                </Select>
              ) : <TextInput value={currentUser.name} disabled />}
            </Field>
            <Field label="Lead stage">
              <Select value={form.leadStage} onChange={(e) => set("leadStage")(e.target.value)}>
                {LEAD_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            </Field>
            <Field label="Date"><TextInput type="date" value={form.date || ""} onChange={(e) => set("date")(e.target.value)} /></Field>
            <Field label="Next follow-up"><TextInput type="date" value={form.nextFollowUp || ""} onChange={(e) => set("nextFollowUp")(e.target.value)} /></Field>
            <Field label="Deal value (USD)"><TextInput type="number" value={form.dealValue || ""} onChange={(e) => set("dealValue")(e.target.value)} placeholder="0" /></Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => set("status")(e.target.value)}>
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            </Field>
          </div>
          <div className="mt-3">
            <Field label="Remarks"><textarea value={form.remarks || ""} onChange={(e) => set("remarks")(e.target.value)} rows={2} className={inputCls + " resize-none"} /></Field>
          </div>
        </section>

        <section>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-400">DISC profiling</h4>
          <div className="grid grid-cols-2 gap-2">
            <YesNoToggle label="Fast replies?" value={form.fastReplies} onChange={set("fastReplies")} />
            <YesNoToggle label="Needs details?" value={form.needsDetails} onChange={set("needsDetails")} />
            <YesNoToggle label="Relationship driven?" value={form.relationshipDriven} onChange={set("relationshipDriven")} />
            <YesNoToggle label="Vision focused?" value={form.visionFocused} onChange={set("visionFocused")} />
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg p-3" style={{ backgroundColor: discM.bg }}>
            <Badge color={discM.color} bg="white">{computed.discType}</Badge>
            <span className="text-sm font-medium" style={{ color: discM.color }}>{computed.communicationStrategy}</span>
          </div>
        </section>

        <section>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-400">Lead scoring (0–3 each)</h4>
          <div className="grid grid-cols-2 gap-2">
            {SCORE_FIELDS.map((f) => (
              <ScoreSelect key={f.key} label={f.label} value={Number(form[f.key]) || 0} onChange={set(f.key)} />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl p-4 sm:grid-cols-4" style={{ backgroundColor: tempM.bg }}>
            <div><div className="text-[10px] font-bold uppercase text-slate-400">Trust score</div><div className="font-sora text-lg font-bold text-slate-800">{computed.trustScore}</div></div>
            <div><div className="text-[10px] font-bold uppercase text-slate-400">Commercial score</div><div className="font-sora text-lg font-bold text-slate-800">{computed.commercialScore}</div></div>
            <div><div className="text-[10px] font-bold uppercase text-slate-400">Temperature</div><Badge color={tempM.color} bg="white">{computed.temperature}</Badge></div>
            <div><div className="text-[10px] font-bold uppercase text-slate-400">Escalation</div><div className="font-sora text-lg font-bold" style={{ color: computed.escalation === "YES" ? "#DC2626" : "#0F172A" }}>{computed.escalation}</div></div>
          </div>
          <p className="mt-2 text-xs text-slate-400">Auto recommendation: <span className="font-medium text-slate-600">{computed.autoRecommendation}</span> · Priority: <span className="font-medium text-slate-600">{computed.priority}</span></p>
        </section>

        <ErrorNote>{error}</ErrorNote>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}><Check size={15} /> Save lead</Button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Users (admin)                                                        */
/* ------------------------------------------------------------------ */

export function UserFormModal({ user, onClose, onSave }) {
  const [form, setForm] = useState(user ? { ...user, password: "" } : { name: "", username: "", password: "", role: "bdm", active: true });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  function handleSave() {
    if (!form.name.trim() || !form.username.trim()) return setError("Name and username are required.");
    if (!user && form.password.length < 4) return setError("Password must be at least 4 characters.");
    setError("");
    onSave(form);
  }

  return (
    <Modal title={user ? `Edit ${user.name}` : "Add user"} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Full name"><TextInput value={form.name} onChange={(e) => set("name")(e.target.value)} /></Field>
        <Field label="Username"><TextInput value={form.username} onChange={(e) => set("username")(e.target.value.trim())} disabled={!!user} /></Field>
        <Field label={user ? "Reset password (leave blank to keep current)" : "Password"}>
          <div className="relative">
            <TextInput type={showPw ? "text" : "password"} value={form.password} onChange={(e) => set("password")(e.target.value)} className="pr-9" />
            <button onClick={() => setShowPw((s) => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>
        <Field label="Role">
          <Select value={form.role} onChange={(e) => set("role")(e.target.value)}>
            {Object.entries(ROLE_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}><Check size={15} /> Save user</Button>
        </div>
      </div>
    </Modal>
  );
}

export function UsersView({ users, onEdit, onNew, onToggleActive }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-sora text-xl font-bold text-slate-900">Users & permissions</h1>
          <p className="text-sm text-slate-500">Create logins and control what each role can see.</p>
        </div>
        <Button onClick={onNew}><Plus size={15} /> Add user</Button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <th className="px-4 py-3">Name</th><th className="px-4 py-3">Username</th><th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th><th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const rm = ROLE_META[u.role];
              return (
                <tr key={u.username} className="border-b border-slate-50 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{u.name}</td>
                  <td className="px-4 py-3 text-slate-500">{u.username}</td>
                  <td className="px-4 py-3"><Badge color={rm.color} bg={rm.bg}>{rm.label}</Badge></td>
                  <td className="px-4 py-3"><Badge color={u.active ? "#059669" : "#6B7280"} bg={u.active ? "#ECFDF5" : "#F3F4F6"}>{u.active ? "Active" : "Inactive"}</Badge></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => onEdit(u)} className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><Pencil size={14} /></button>
                      <button onClick={() => onToggleActive(u)} className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                        {u.active ? <Ban size={14} /> : <RotateCcw size={14} />}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ChangePasswordModal({ onClose, onSave }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  async function handleSave() {
    if (next.length < 4) return setError("New password must be at least 4 characters.");
    if (next !== confirm) return setError("Passwords don't match.");
    try {
      await onSave(current, next);
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <Modal title="Change password" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Current password"><TextInput type="password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
        <Field label="New password"><TextInput type="password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        <Field label="Confirm new password"><TextInput type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}><Check size={15} /> Update password</Button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Reference views                                                      */
/* ------------------------------------------------------------------ */

export function DiscPlaybookView() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-sora text-xl font-bold text-slate-900">DISC playbook</h1>
        <p className="text-sm text-slate-500">How to talk to each lead type.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {DISC_PLAYBOOK.map((d) => {
          const m = DISC_META[d.type];
          return (
            <div key={d.type} className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              <div className="px-5 py-4" style={{ backgroundColor: m.bg }}>
                <Badge color={m.color} bg="white">{d.type}</Badge>
                <div className="mt-1.5 font-sora text-base font-bold" style={{ color: m.color }}>{d.traits}</div>
              </div>
              <div className="space-y-2 px-5 py-4 text-sm">
                <div><span className="font-semibold text-slate-500">Strategy — </span><span className="text-slate-700">{d.strategy}</span></div>
                <div><span className="font-semibold text-slate-500">Avoid — </span><span className="text-slate-700">{d.avoid}</span></div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AutomationRulesView() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-sora text-xl font-bold text-slate-900">Automation rules</h1>
        <p className="text-sm text-slate-500">The logic behind every auto-recommendation in this CRM.</p>
      </div>
      <div className="rounded-2xl border border-slate-100 bg-white shadow-sm">
        {AUTOMATION_RULES.map((r, i) => (
          <div key={i} className="flex items-start gap-3 border-b border-slate-50 px-5 py-4 text-sm last:border-0">
            <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[10px] font-bold text-brand">{i + 1}</div>
            <span className="text-slate-700">{r}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
