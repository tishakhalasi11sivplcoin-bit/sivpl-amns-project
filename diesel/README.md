# Diesel Tracker — Standalone

**Stack:** Node + Express + Sequelize (MVC) backend · React + Vite + Tailwind CSS frontend · MySQL.

```
diesel/
├── backend/    # Express + Sequelize MVC API  (port 8083)
└── frontend/   # React + Vite + Tailwind UI   (port 5175)
```

## Quick start

### 1) Database (already done if you imported earlier)
```bash
mysql -u root -p mywebsite < mywebsite-mysql.sql
```
The dump contains `diesel_issue_log` table along with trip/dispatch/equipment tables.

### 2) Backend
```bash
cd backend
cp .env.example .env       # edit DB_PASS
npm install
npm run dev                # http://localhost:8083/api/healthz
```

ℹ Diesel backend defaults to **port 8083** (so it doesn't clash with dispatch on 8080 or trip on 8082). To change, set `PORT=xxxx` in `backend/.env` AND `VITE_API_PORT=xxxx` in `frontend/.env`.

### 3) Frontend
```bash
cd frontend
npm install                # heavy — pulls Radix UI + shadcn deps (~5 min)
npm run dev                # http://localhost:5175
```

## Routes (in browser)

- `/`             → **DieselTracker** — Issue / Purchase entry, AI slip parse, push to DB
- `/reports`     → **DieselReports** — per-equipment consumption, KMPL / L/hr

## API endpoints (current backend)

- `GET    /api/healthz`
- `GET    /api/diesel-issue`              — list (filters: `from`, `to`, `shift`, `equipment`)
- `GET    /api/diesel-issue/summary`      — totals + byEquipment + byDate + byOperatorEquipment
- `POST   /api/diesel-issue/bulk`         — bulk insert parsed rows
- `DELETE /api/diesel-issue/:id`          — remove one row

### Not implemented (need Google AI key + extra wiring):
- `POST /api/diesel-slip/parse`  — AI slip OCR (Gemini). DieselTracker's "Scan slip" button will fail until wired.

## MVC layout (backend)

```
backend/src/
├── config/      database.js · env.js
├── models/      DieselIssueLog.js · index.js
├── controllers/ dieselIssueController.js
├── routes/      dieselIssue.routes.js · index.js
├── middleware/  errorHandler.js · requestLogger.js
├── utils/       asyncHandler.js
├── app.js
└── server.js
```

## Notes

- The summary endpoint uses MySQL 8 window functions (`ROW_NUMBER() OVER`)
  to pick chronological first/last KM and HMR readings per equipment.
  Requires MySQL **8.0+**.
- Apps Script snippet inside DieselTracker already creates month-wise tabs
  (e.g. `Diesel Issue-April.26`, `Diesel Purchase-April.26`) — no change needed.
