import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const authRouter = Router();

async function userCount() {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM users");
  return rows[0].n;
}
function publicUser(u) {
  return { username: u.username, name: u.name, role: u.role, active: u.active };
}
function sign(u) {
  return jwt.sign({ username: u.username, role: u.role, name: u.name }, process.env.JWT_SECRET, { expiresIn: "12h" });
}

// Tells the frontend whether to show "sign in" or "create the first admin account".
authRouter.get("/setup-status", asyncHandler(async (req, res) => {
  res.json({ needsSetup: (await userCount()) === 0 });
}));

authRouter.post("/setup", asyncHandler(async (req, res) => {
  if ((await userCount()) > 0) return res.status(400).json({ error: "Setup has already been completed." });
  const { name, username, password } = req.body || {};
  if (!name?.trim() || !username?.trim() || !password || password.length < 6) {
    return res.status(400).json({ error: "Name, username, and a password of at least 6 characters are required." });
  }
  const hash = bcrypt.hashSync(password, 10);
  const { rows } = await pool.query(
    "INSERT INTO users (username, name, password_hash, role, active) VALUES ($1, $2, $3, 'admin', TRUE) RETURNING *",
    [username.trim().toLowerCase(), name.trim(), hash]
  );
  const user = rows[0];
  res.json({ token: sign(user), user: publicUser(user) });
}));

authRouter.post("/login", asyncHandler(async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "Enter your username and password." });
  const { rows } = await pool.query("SELECT * FROM users WHERE username = $1", [String(username).trim().toLowerCase()]);
  const user = rows[0];
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: "Incorrect username or password." });
  }
  if (!user.active) return res.status(403).json({ error: "This account has been deactivated." });
  res.json({ token: sign(user), user: publicUser(user) });
}));

authRouter.get("/me", requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM users WHERE username = $1", [req.user.username]);
  const user = rows[0];
  if (!user) return res.status(404).json({ error: "User not found." });
  res.json({ user: publicUser(user) });
}));

authRouter.post("/change-password", requireAuth, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 4) return res.status(400).json({ error: "New password must be at least 4 characters." });
  const { rows } = await pool.query("SELECT * FROM users WHERE username = $1", [req.user.username]);
  const user = rows[0];
  if (!bcrypt.compareSync(currentPassword || "", user.password_hash)) {
    return res.status(401).json({ error: "Current password is incorrect." });
  }
  const hash = bcrypt.hashSync(newPassword, 10);
  await pool.query("UPDATE users SET password_hash = $1 WHERE username = $2", [hash, user.username]);
  res.json({ ok: true });
}));
