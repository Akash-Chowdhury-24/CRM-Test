const BASE = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

let token = localStorage.getItem("wpd-crm-token") || null;

export function setToken(t) {
  token = t;
  if (t) localStorage.setItem("wpd-crm-token", t);
  else localStorage.removeItem("wpd-crm-token");
}
export function getToken() {
  return token;
}

async function request(path, options = {}) {
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

export const api = {
  setupStatus: () => request("/auth/setup-status"),
  setup: (body) => request("/auth/setup", { method: "POST", body }),
  login: (body) => request("/auth/login", { method: "POST", body }),
  me: () => request("/auth/me"),
  changePassword: (body) => request("/auth/change-password", { method: "POST", body }),

  listUsers: () => request("/users"),
  listAssignableUsers: () => request("/users/assignable"),
  createUser: (body) => request("/users", { method: "POST", body }),
  updateUser: (username, body) => request(`/users/${encodeURIComponent(username)}`, { method: "PUT", body }),
  toggleUserActive: (username) => request(`/users/${encodeURIComponent(username)}/toggle-active`, { method: "PATCH" }),

  listLeads: () => request("/leads"),
  createLead: (body) => request("/leads", { method: "POST", body }),
  updateLead: (id, body) => request(`/leads/${id}`, { method: "PUT", body }),
  deleteLead: (id) => request(`/leads/${id}`, { method: "DELETE" }),
};
