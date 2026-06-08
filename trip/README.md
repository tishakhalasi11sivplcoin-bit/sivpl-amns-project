# Trip Tracker (Production Log) — Standalone

**Stack:** Node + Express + Sequelize (MVC) backend · React + Vite + Tailwind CSS frontend · MySQL.

```
trip/
├── backend/    # Express + Sequelize MVC API  (port 8080)
└── frontend/   # React + Vite + Tailwind UI   (port 5174)
```

## Quick start

### 1) Database (already done if you imported dispatch)
```bash
mysql -u root -p mywebsite < mywebsite-mysql.sql
```
The dump contains `trip_log` table along with dispatch, equipment, and diesel tables.

### 2) Backend
```bash
cd backend
cp .env.example .env       # edit DB_PASS
npm install
npm run dev                # http://localhost:8080/api/healthz
```

⚠ If you already run the dispatch backend on port 8080, **stop it first** OR change `PORT=8081` in `.env` and update `frontend/vite.config.js` proxy target.

### 3) Frontend
```bash
cd frontend
npm install                # heavy — pulls Radix UI + shadcn deps (~5 min)
npm run dev                # http://localhost:5174
```

## Routes (in browser)

- `/`             → **TripParser** — paste WhatsApp shift log, parse, edit, push to DB
- `/reports`      → **Reports** — KPI dashboard (Production / Breakdown / Idle / Bottleneck)
- `/mis-report`   → **MIS Report** — weekly + monthly aggregations *(needs extra backend endpoints — see below)*

## API endpoints (current backend)

- `GET    /api/healthz`
- `GET    /api/trip-log`              — list (filters: `from`, `to`, `shift`, `reportType`)
- `GET    /api/trip-log/summary`      — KPIs + activity rollups
- `POST   /api/trip-log/bulk`         — bulk insert parsed rows
- `DELETE /api/trip-log/:id`          — remove one row

### Not yet implemented (MIS Report views need these):
- `GET /api/trip-log/mis-weekly`
- `GET /api/trip-log/mis-monthly`
- `POST /api/trip-parser/ocr-chat`    — for image-paste OCR
- `GET/PUT /api/equipment-capacity`   — equipment capacity master

MisReport.jsx will show errors until these are added — open it later or skip the menu.

## MVC layout (backend)

```
backend/src/
├── config/      database.js · env.js
├── models/      TripLog.js · index.js
├── controllers/ tripLogController.js
├── routes/      tripLog.routes.js · index.js
├── middleware/  errorHandler.js · requestLogger.js
├── utils/       asyncHandler.js · dateRange.js
├── app.js
└── server.js
```

## Frontend layout

- `src/pages/TripParser.jsx`  — WhatsApp parser (2629 lines, all logic preserved)
- `src/pages/Reports.jsx`     — Reports dashboard (2899 lines)
- `src/pages/MisReport.jsx`   — MIS report (1941 lines — needs extra backend)
- `src/components/ui/*`       — 55 shadcn UI components (Radix-based)
- `src/hooks/*`, `src/lib/*`
- `src/App.jsx`               — wouter router
