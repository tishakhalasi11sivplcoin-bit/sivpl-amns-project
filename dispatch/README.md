# Dispatch Tracker — Full Standalone Code

**Stack:** Node + Express + Sequelize (MVC) backend · React + Vite + Tailwind CSS frontend · MySQL.

```
dispatch/
├── backend/    # Express + Sequelize MVC API  (port 8080)
└── frontend/   # React + Vite + Tailwind UI   (port 5173)
```

## Quick start

### 1) Database (one time)
```bash
mysql -u root -p
> CREATE DATABASE IF NOT EXISTS mywebsite CHARACTER SET utf8mb4;
> exit;
mysql -u root -p mywebsite < mywebsite-mysql.sql
```

### 2) Backend
```bash
cd backend
cp .env.example .env       # edit DB_PASS
npm install
npm run dev                # http://localhost:8080/api/healthz
```

### 3) Frontend
```bash
cd frontend
npm install
npm run dev                # http://localhost:5173
```

Frontend auto-proxies `/api` → backend (see `vite.config.ts`).

## API

- `GET    /api/healthz`
- `POST   /api/dispatch-log/bulk`     — bulk insert parsed rows
- `GET    /api/dispatch-log`          — list (`?startDate&endDate&shift&destination`)
- `GET    /api/dispatch-log/summary`  — aggregations (totals, byArea, byDate, byShift, byVehicle, byDriver)

## File map

**Backend (MVC):**
- `src/config/`      → database.js, env.js
- `src/models/`      → DispatchLog.js, index.js  *(Model)*
- `src/controllers/` → dispatchLogController.js  *(Controller)*
- `src/routes/`      → dispatchLog.routes.js, index.js  *(View = JSON)*
- `src/middleware/`  → errorHandler.js, requestLogger.js
- `src/utils/`       → asyncHandler.js, dateRange.js
- `src/app.js`, `src/server.js`

**Frontend:**
- `src/pages/dispatch/DispatchParser.tsx` — WhatsApp paste parser (501 lines)
- `src/pages/dispatch/DispatchReports.tsx` — 4-view reports dashboard (448 lines)
- `src/pages/dispatch/parser.ts` — WhatsApp parsing engine (295 lines)
- `src/pages/dispatch/drivers.ts` — driver master + normalisation (124 lines)
- `src/pages/dispatch/utils.ts` — shared helpers (77 lines)
- `src/api/client.ts`, `src/App.tsx`, `src/main.tsx`, `src/layouts/`, `src/components/`
