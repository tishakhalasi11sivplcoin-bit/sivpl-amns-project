# Equipment Log Sheet — Standalone

**Stack:** Node + Express + Sequelize (MVC) backend · React + Vite + Tailwind CSS frontend · MySQL.

```
equipment/
├── backend/    # Express + Sequelize MVC API  (port 8084)
└── frontend/   # React + Vite + Tailwind UI   (port 5176)
```

## Quick start

### 1) Database
Shared `mywebsite` MySQL DB (same as trip / dispatch / diesel). Equipment Log
will auto-create the `equipment_log` table on first run if missing.

### 2) Backend
```powershell
cd backend
copy .env.example .env       # edit DB_PASS if needed
npm install
npm run dev                  # http://localhost:8084/api/healthz
```

ℹ Equipment backend defaults to **port 8084** (dispatch 8080, trip 8082, diesel 8083).
Override via `PORT=xxxx` in `backend/.env` + `VITE_API_PORT=xxxx` in `frontend/.env`.

### 3) Frontend
```powershell
cd frontend
npm install
npm run dev                  # http://localhost:5176
```

## Pages (in browser)

- `/`                  → **EquipmentLog** — daily HMR + KM entry, push to Sheet + DB
- `/reports`           → **EquipmentReports** — landing page for the 3 reports below
- `/operator-diesel`   → **OperatorDieselReport** — per-operator diesel + L/hr from diesel-issue data
- `/driver-breakdown`  → **DriverBreakdownReport** — driver contribution to breakdowns

(Check `src/App.jsx` for the exact route names if they differ.)

## API endpoints

**Owned by this backend:**
- `POST /api/equipment-log/bulk`               — bulk insert daily readings
- `GET  /api/equipment-log`                    — list (filters: from, to, shift, department, equipment)
- `GET  /api/equipment-log/consumption-summary` — per-equipment first opening / last closing HMR & KM
- `GET  /api/equipment-log/driver-dashboard`   — operator ↔ equipment days pivot

**Cross-tracker reads (same MySQL DB, read-only models):**
- `GET  /api/diesel-issue/summary`             — diesel totals + per-equipment + per-operator (mirrors diesel backend)
- `GET  /api/reports/driver-breakdown`         — joins `diesel_issue_log` (HMR readings) with `trip_log` (Maintenance counts)

> Because all 4 trackers share the same `mywebsite` MySQL DB, the equipment
> backend can directly query `diesel_issue_log` and `trip_log` without needing
> the diesel/trip backends to be running. Just make sure those tables exist
> (i.e. you've run the trip + diesel backends at least once with AUTO_SYNC).

## MVC layout (backend)

```
backend/src/
├── config/      database.js · env.js
├── models/      EquipmentLog.js · DieselIssueLog.js · TripLog.js · index.js
├── controllers/ equipmentLogController.js · reportsController.js · dieselSummaryController.js
├── routes/      equipmentLog.routes.js · index.js
├── middleware/  errorHandler.js · requestLogger.js
├── utils/       asyncHandler.js
├── app.js
└── server.js
```

## Notes

- Complex chronological "first/last reading" queries use **MySQL 8 window
  functions** (`ROW_NUMBER() OVER`). Requires MySQL **8.0+**.
- `equipment_log` is auto-created. `diesel_issue_log` + `trip_log` are NOT
  created by this backend — they belong to the diesel + trip backends. If
  reports return empty data, run those backends first to seed the schemas.
- Apps Script snippet inside EquipmentLog already creates per-department
  monthly tabs — no change needed.
