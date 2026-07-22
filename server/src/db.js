// Database: PostgreSQL, accessed through node-postgres (`pg`) with a
// connection pool. Point DATABASE_URL (in .env) at any Postgres instance —
// the docker-compose.yml at the project root spins up one locally.
import pg from "pg";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id            SERIAL PRIMARY KEY,
      username      TEXT UNIQUE NOT NULL,
      name          TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role          TEXT NOT NULL CHECK (role IN ('admin','sales_head','bdm')),
      active        BOOLEAN NOT NULL DEFAULT TRUE,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS leads (
      id                      SERIAL PRIMARY KEY,
      company                 TEXT NOT NULL,
      contact                 TEXT,
      industry                TEXT,
      source                  TEXT,
      assigned_bdm            TEXT NOT NULL REFERENCES users(username),
      lead_stage              TEXT NOT NULL DEFAULT 'Suspect',
      date                    TEXT,
      next_follow_up          TEXT,
      fast_replies            TEXT NOT NULL DEFAULT 'No',
      needs_details           TEXT NOT NULL DEFAULT 'No',
      relationship_driven     TEXT NOT NULL DEFAULT 'No',
      vision_focused          TEXT NOT NULL DEFAULT 'No',
      decision_access         INTEGER NOT NULL DEFAULT 0,
      urgency                 INTEGER NOT NULL DEFAULT 0,
      budget                  INTEGER NOT NULL DEFAULT 0,
      service_fit             INTEGER NOT NULL DEFAULT 0,
      communication_quality   INTEGER NOT NULL DEFAULT 0,
      long_term_potential     INTEGER NOT NULL DEFAULT 0,
      network_value           INTEGER NOT NULL DEFAULT 0,
      deal_value              NUMERIC DEFAULT 0,
      status                  TEXT NOT NULL DEFAULT 'Active',
      remarks                 TEXT,
      created_by              TEXT,
      created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}
