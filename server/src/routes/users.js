import { Router } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const usersRouter = Router();
usersRouter.use(requireAuth);

function publicUser(u) {
  return { username: u.username, name: u.name, role: u.role, active: u.active };
}

// Read-only, minimal list so Sales Head can assign/reassign leads to anyone.
// Full user management below stays admin-only.
usersRouter.get("/assignable", requireRole("admin", "sales_head"), asyncHandler(async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM users WHERE active = TRUE ORDER BY name");
  res.json({ users: rows.map(publicUser) });
}));

usersRouter.get("/", requireRole("admin"), asyncHandler(async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM users ORDER BY name");
  res.json({ users: rows.map(publicUser) });
}));

usersRouter.post("/", requireRole("admin"), asyncHandler(async (req, res) => {
  const { name, username, password, role } = req.body || {};
  if (!name?.trim() || !username?.trim() || !password || password.length < 4) {
    return res.status(400).json({ error: "Name, username, and a password of at least 4 characters are required." });
  }
  if (!["admin", "sales_head", "bdm"].includes(role)) return res.status(400).json({ error: "Invalid role." });
  const existing = await pool.query("SELECT 1 FROM users WHERE username = $1", [username.trim().toLowerCase()]);
  if (existing.rowCount > 0) return res.status(409).json({ error: "That username is already taken." });
  const hash = bcrypt.hashSync(password, 10);
  await pool.query(
    "INSERT INTO users (username, name, password_hash, role, active) VALUES ($1, $2, $3, $4, TRUE)",
    [username.trim().toLowerCase(), name.trim(), hash, role]
  );
  res.json({ ok: true });
}));

usersRouter.put("/:username", requireRole("admin"), asyncHandler(async (req, res) => {
  const { name, role, password } = req.body || {};
  const { rows } = await pool.query("SELECT * FROM users WHERE username = $1", [req.params.username]);
  const user = rows[0];
  if (!user) return res.status(404).json({ error: "User not found." });
  if (!["admin", "sales_head", "bdm"].includes(role)) return res.status(400).json({ error: "Invalid role." });
  if (password) {
    const hash = bcrypt.hashSync(password, 10);
    await pool.query("UPDATE users SET name = $1, role = $2, password_hash = $3 WHERE username = $4", [name?.trim() || user.name, role, hash, user.username]);
  } else {
    await pool.query("UPDATE users SET name = $1, role = $2 WHERE username = $3", [name?.trim() || user.name, role, user.username]);
  }
  res.json({ ok: true });
}));

usersRouter.patch("/:username/toggle-active", requireRole("admin"), asyncHandler(async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM users WHERE username = $1", [req.params.username]);
  const user = rows[0];
  if (!user) return res.status(404).json({ error: "User not found." });
  if (user.role === "admin" && user.active) {
    const { rows: adminRows } = await pool.query("SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin' AND active = TRUE");
    if (adminRows[0].n <= 1) return res.status(400).json({ error: "You need at least one active admin." });
  }
  await pool.query("UPDATE users SET active = $1 WHERE username = $2", [!user.active, user.username]);
  res.json({ ok: true });
}));
