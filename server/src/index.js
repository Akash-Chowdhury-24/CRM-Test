import "dotenv/config";
import express from "express";
import cors from "cors";
import { initDb } from "./db.js";
import { authRouter } from "./routes/auth.js";
import { usersRouter } from "./routes/users.js";
import { leadsRouter } from "./routes/leads.js";

if (!process.env.JWT_SECRET) {
  console.error("Missing JWT_SECRET. Copy .env.example to .env and set one before starting the server.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("Missing DATABASE_URL. Copy .env.example to .env and point it at your Postgres instance (see docker-compose.yml).");
  process.exit(1);
}

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/leads", leadsRouter);

app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === "23503") return res.status(400).json({ error: "That references a user or record that doesn't exist." });
  if (err.code === "23505") return res.status(409).json({ error: "That value is already in use." });
  res.status(500).json({ error: "Something went wrong on the server." });
});

const PORT = process.env.PORT || 4000;
initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`WPD CRM API running at http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error("Could not connect to Postgres. Is it running? (docker compose up -d)");
    console.error(err.message);
    process.exit(1);
  });
