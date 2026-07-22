# WPD Lead Intelligence CRM

A local, self-hosted CRM built from WPD's "Lead Intelligence OS" spreadsheet —
same DISC profiling, same 7-field scoring engine, same temperature/priority
logic, now as a real multi-user web app with its own database.

## Technologies used

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite |
| Styling | Tailwind CSS |
| Icons | lucide-react |
| Backend | Node.js + Express |
| **Database** | **PostgreSQL**, accessed via `pg` (node-postgres) with a connection pool |
| Auth | JSON Web Tokens (jsonwebtoken) + password hashing (bcryptjs) |
| Dev tooling | Docker Compose (runs Postgres locally), concurrently (runs both servers with one command) |

Requires **Node.js 18.18+** and **Docker** (for the local Postgres container).
Check with `node -v` and `docker -v`.

## Project layout

```
wpd-crm/
├── docker-compose.yml     local Postgres, one command to start
├── server/                Express API
│   └── src/
│       ├── db.js              Postgres connection pool + schema
│       ├── scoring.js         DISC/temperature/priority formulas (from the spreadsheet)
│       ├── middleware/        JWT auth + role checks
│       ├── routes/            auth, users, leads endpoints
│       └── utils/asyncHandler.js   error-safe wrapper for async routes
└── client/                React app (Vite + Tailwind)
    └── src/
        ├── api.js             talks to the backend
        ├── scoring.js         mirrors server/scoring.js for live preview in the form
        ├── components.jsx     all screens & UI pieces
        └── App.jsx            top-level state & routing
```

## Running it locally

```bash
# 1. Start Postgres (creates the wpd_crm database automatically)
docker compose up -d

# 2. Install everything (run once)
npm run install:all

# 3. Set up the server's environment
cd server
cp .env.example .env
# open .env and set JWT_SECRET to any long random string
# DATABASE_URL is already pointed at the docker-compose Postgres — leave as is
# unless you're using a different Postgres instance

# 4. From the project root, start both the API and the frontend
cd ..
npm run dev
```

- Postgres runs at `localhost:5432` (inside Docker)
- Backend runs at `http://localhost:4000`
- Frontend runs at `http://localhost:5173` — open this in your browser

The server creates its tables automatically on first start — no manual
migration step. The first person to open the app creates the admin account
(one-time setup screen). After that, only the admin can create further
logins, from the **Users** tab.

If you'd rather run client/server separately (e.g. two terminal tabs):
```bash
cd server && npm run dev
cd client && npm run dev
```

To stop Postgres: `docker compose down` (your data stays in a Docker volume
and comes back next time you run `docker compose up -d`). To wipe it
completely: `docker compose down -v`.

### Not using Docker?

Any Postgres instance works — a native install, or a free hosted one like
Supabase or Neon (handy if you want the database reachable even before you
deploy the rest of the app). Just point `DATABASE_URL` in `server/.env` at
it, e.g.:
```
DATABASE_URL=postgresql://user:password@host:5432/database
```

## Permission model

- **Admin** — full lead access, plus the only role that can add/edit users, reset passwords, and deactivate accounts.
- **Sales Head** — sees and edits every lead, can reassign leads to anyone, but can't touch user accounts.
- **BDM** — sees and edits only leads assigned to them. Can't delete leads or see other people's pipeline.

All of this is enforced **on the server**, not just hidden in the UI — a BDM calling the API directly still can't read or edit someone else's lead. Tested directly against the database, including that a bad request can't crash the server (Postgres errors are caught and turned into clean error responses, not a process crash).

## About the scoring engine

`server/src/scoring.js` is a direct port of the spreadsheet's formulas:
DISC type from the four Yes/No questions, Trust Score and Commercial Score
from the seven 0–3 fields, temperature from the Lead Intelligence Index, and
priority/auto-recommendation from temperature.

**One thing to know:** the workbook sets the HOT threshold at `LII >= 27`,
but LII is a sum of 7 fields scored 0–3 each, so its real maximum is 21 —
meaning no lead can currently reach HOT. This is kept exactly as the
spreadsheet defines it. To make HOT reachable, edit the thresholds at the
top of `server/src/scoring.js` (and mirror the change in `client/src/scoring.js`):

```js
export const TEMPERATURE_THRESHOLDS = { HOT: 18, WARM: 13, COLD: 7 }; // example fix
```

## Backing up your data

With Docker, your database lives in a named volume (`wpd_pg_data`). To back
it up:
```bash
docker compose exec db pg_dump -U wpd wpd_crm > backup.sql
```
To restore: `docker compose exec -T db psql -U wpd wpd_crm < backup.sql`

## Deploying beyond localhost

This is built to run on one machine for your team. To put it on the internet
(its own domain, always-on, accessible outside your office) you'd deploy the
`server` folder to a host like Railway or Render (both offer managed
Postgres too, so the database migration you just did sets you up well for
this), point the client's `VITE_API_URL` at that server's URL, and
build+host the `client` folder as a static site. That's a separate step from
this local setup — ask if you want a hand with it.
"# CRM-Test" 
