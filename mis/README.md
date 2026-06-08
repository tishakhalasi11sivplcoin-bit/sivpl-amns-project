# MIS Reports — SIVPL-AMNS

Read-mostly reporting tracker. Pulls data from the same MySQL `mywebsite` database that the other 4 trackers (trip, equipment, diesel, dispatch) write to.

## What it shows

4 reports in a single sidebar UI:

1. **MIS Weekly Report** — productivity cross-tab per `report_type` × activity for the chosen window.
2. **MIS Monthly Report** — same cross-tab + Top-10 downtime reasons per `report_type`.
3. **HEMM D-P Dash Board** — per-equipment Diesel × Productivity (running hours, km, trips, total litres) with editable Avg Qty/Trip master.
4. **Driver Dashboard** — operator × equipment pivot of distinct days worked.

## Data sources (read-only)

| Table                | Owner         | Used for                                  |
|----------------------|---------------|-------------------------------------------|
| `trip_log`           | trip backend  | MIS weekly / monthly                      |
| `equipment_log`      | equipment bk. | HEMM dash, Driver dash                    |
| `diesel_issue_log`   | diesel bk.    | HEMM dash (litres per equipment)          |
| `equipment_capacity` | **MIS bk.**   | HEMM dash Avg Qty/Trip — OWNED HERE, CRUD |

The MIS backend declares Sequelize models for all 4 tables but only owns `equipment_capacity`. `AUTO_SYNC=true` will create only the missing tables (others are already created by their respective trackers); it never alters existing schema (`alter: false`).

## Setup

### One-time

```powershell
cd mis\backend
copy .env.example .env
npm install

cd ..\frontend
npm install
```

### Run

Open 2 PowerShell windows:

```powershell
# Backend
cd mis\backend
npm run dev
# → [server] listening on http://localhost:8085

# Frontend
cd mis\frontend
npm run dev
# → Local: http://localhost:5177/
```

Open `http://localhost:5177` in your browser. Use the left sidebar to switch between the 4 reports. Default date range = current month.

## Ports

- Backend: **8085**
- Frontend: **5177**

If 8085 is in use, edit `mis/backend/.env` (`PORT=8086`) AND `mis/frontend/.env` (`VITE_API_PORT=8086`) — restart both.

## API endpoints

```
GET  /api/healthz
GET  /api/trip-log/mis-weekly?from=&to=
GET  /api/trip-log/mis-monthly?from=&to=&topN=10
GET  /api/equipment-log/driver-dashboard?from=&to=
GET  /api/hemm-dashboard?from=&to=
GET  /api/equipment-capacity
PUT  /api/equipment-capacity                body: {equipment, avgQtyPerTrip}
```

All responses use the `{ok: true, ...}` / `{ok: false, error: "..."}` envelope.

## Notes

- "EOD" activity rows are surfaced as "Idle" in the MIS weekly/monthly cross-tab (matches user's template).
- HEMM dashboard's equipment list is driven by `equipment_log` only — diesel-only equipment (fuel issued but no shift logged) are intentionally not surfaced.
- Equipment name strings MUST match across `equipment_log`, `diesel_issue_log`, and `equipment_capacity` for the HEMM join to work. Master list lives in equipment_capacity (auto-grows as users inline-edit).
