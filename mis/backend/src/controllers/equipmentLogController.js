const { sequelize } = require("../models");
const asyncHandler = require("../utils/asyncHandler");

// ─── GET /api/equipment-log/driver-dashboard?from=&to= ──────────────────────
// Operator × equipment pivot — "days" = COUNT(DISTINCT entry_date).
exports.driverDashboard = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const conds = ["1=1"]; const repl = {};
  if (from) { conds.push("entry_date >= :from"); repl.from = from; }
  if (to) { conds.push("entry_date <= :to"); repl.to = to; }
  const where = conds.join(" AND ");

  const opExpr = "COALESCE(NULLIF(TRIM(operator), ''), '(no operator)')";
  const eqExpr = "COALESCE(NULLIF(TRIM(equipment), ''), '(no equipment)')";

  const rows = await sequelize.query(
    `SELECT ${opExpr} AS operator, ${eqExpr} AS equipment,
            COUNT(DISTINCT entry_date) AS days
     FROM equipment_log WHERE ${where}
     GROUP BY ${opExpr}, ${eqExpr}`,
    { replacements: repl, type: sequelize.QueryTypes.SELECT }
  );

  const opMap = new Map();
  for (const r of rows) {
    const days = Number(r.days) || 0;
    const b = opMap.get(r.operator) || { operator: r.operator, total: 0, items: [] };
    b.items.push({ equipment: r.equipment, days });
    b.total += days;
    opMap.set(r.operator, b);
  }
  const byOperator = Array.from(opMap.values())
    .map((b) => ({ ...b, items: b.items.sort((a, z) => a.equipment.localeCompare(z.equipment)) }))
    .sort((a, z) => a.operator.localeCompare(z.operator));

  const eqMap = new Map();
  for (const r of rows) {
    const days = Number(r.days) || 0;
    const b = eqMap.get(r.equipment) || { equipment: r.equipment, total: 0, items: [] };
    b.items.push({ operator: r.operator, days });
    b.total += days;
    eqMap.set(r.equipment, b);
  }
  const byEquipment = Array.from(eqMap.values())
    .map((b) => ({ ...b, items: b.items.sort((a, z) => a.operator.localeCompare(z.operator)) }))
    .sort((a, z) => a.equipment.localeCompare(z.equipment));

  const grandTotal = rows.reduce((acc, r) => acc + (Number(r.days) || 0), 0);
  res.json({ ok: true, from: from || null, to: to || null, grandTotal, byOperator, byEquipment });
});
