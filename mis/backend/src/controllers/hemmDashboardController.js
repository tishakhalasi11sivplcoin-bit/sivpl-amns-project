const { sequelize, EquipmentCapacity } = require("../models");
const asyncHandler = require("../utils/asyncHandler");

// ─── GET /api/hemm-dashboard?from=&to= ─────────────────────────────────────
// Per-equipment Diesel × Productivity for the HEMM D-P MIS dashboard.
//
// Source data:
//   1. equipment_log     — runningHours, runningKms, trips (sum across shifts,
//                          Production + Dispatch pooled together)
//   2. diesel_issue_log  — totalLitres per equipment (left join, 0 if none)
//   3. equipment_capacity — avgQtyPerTrip master (user-edited)
//
// Equipment list driven by equipment_log only — diesel-only equipment (fuel
// issued but no shift logged) intentionally not surfaced.
exports.hemmDashboard = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from || "") || !/^\d{4}-\d{2}-\d{2}$/.test(to || "")) {
    return res.status(400).json({ ok: false, error: "Need from + to as YYYY-MM-DD" });
  }
  const repl = { from, to };

  const eqExpr = "COALESCE(NULLIF(TRIM(equipment), ''), '(no equipment)')";

  const [byEquipment, byDiesel, capacities] = await Promise.all([
    sequelize.query(
      `SELECT ${eqExpr} AS equipment,
              COUNT(*) AS shifts,
              COALESCE(SUM(running_hours), 0) AS runningHours,
              COALESCE(SUM(running_km), 0) AS runningKms,
              COALESCE(SUM(no_of_trips), 0) AS trips,
              MAX(entry_date) AS lastSeen
       FROM equipment_log
       WHERE entry_date >= :from AND entry_date <= :to
       GROUP BY ${eqExpr}`,
      { replacements: repl, type: sequelize.QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT ${eqExpr} AS equipment,
              COALESCE(SUM(qty_litres), 0) AS totalLitres,
              COUNT(*) AS issues
       FROM diesel_issue_log
       WHERE entry_date >= :from AND entry_date <= :to
       GROUP BY ${eqExpr}`,
      { replacements: repl, type: sequelize.QueryTypes.SELECT }
    ),
    EquipmentCapacity.findAll({ raw: true }),
  ]);

  const litresByEquip = new Map();
  for (const d of byDiesel) {
    litresByEquip.set(d.equipment, {
      litres: Number(d.totalLitres) || 0,
      issues: Number(d.issues) || 0,
    });
  }
  const capByEquip = new Map();
  for (const c of capacities) capByEquip.set(c.equipment, Number(c.avg_qty_per_trip) || 0);

  const rows = byEquipment.map((e) => {
    const d = litresByEquip.get(e.equipment);
    return {
      equipment: e.equipment,
      totalLitres: d?.litres ?? 0,
      runningHours: Number(e.runningHours) || 0,
      runningKms: Number(e.runningKms) || 0,
      trips: Number(e.trips) || 0,
      avgQtyPerTrip: capByEquip.get(e.equipment) ?? 0,
      shifts: Number(e.shifts) || 0,
      dieselIssues: d?.issues ?? 0,
      lastSeen: e.lastSeen,
    };
  });
  rows.sort((a, b) => a.equipment.localeCompare(b.equipment));

  res.json({ ok: true, from, to, rows });
});
