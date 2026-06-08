const sequelize = require("../config/database");
const asyncHandler = require("../utils/asyncHandler");

// ─── GET /api/reports/driver-breakdown ────────────────────────────────────────
// Joins diesel_issue_log (per-operator/equipment HMR readings + litres) with
// trip_log (Maintenance event counts per equipment) to power the Driver
// Breakdown Contribution report.
exports.driverBreakdown = asyncHandler(async (req, res) => {
  const { from, to, shift } = req.query;

  const dieselConds = ["1=1"];
  const tripConds = ["activity = 'Maintenance'"];
  const repl = {};
  if (from) {
    dieselConds.push("entry_date >= :from");
    tripConds.push("entry_date >= :from");
    repl.from = from;
  }
  if (to) {
    dieselConds.push("entry_date <= :to");
    tripConds.push("entry_date <= :to");
    repl.to = to;
  }
  if (shift && shift !== "All") {
    dieselConds.push("shift = :shift");
    repl.shift = shift;
  }
  const dieselWhere = dieselConds.join(" AND ");
  const tripWhere = tripConds.join(" AND ");

  const opExpr = "COALESCE(NULLIF(TRIM(operator), ''), '(no operator)')";
  const eqExpr = "COALESCE(NULLIF(TRIM(equipment), ''), '(no equipment)')";

  const [byOperatorEquipment, breakdownsByEquipment] = await Promise.all([
    sequelize.query(`
      SELECT
        ${opExpr} AS operator,
        ${eqExpr} AS equipment,
        COUNT(*) AS issues,
        COALESCE(SUM(qty_litres), 0) AS totalLitres,
        MAX(CASE WHEN hmr_asc = 1 THEN hmr_reading END) AS hmrFirst,
        MAX(CASE WHEN hmr_desc = 1 THEN hmr_reading END) AS hmrLast,
        MAX(entry_date) AS lastSeen
      FROM (
        SELECT *,
          ROW_NUMBER() OVER (PARTITION BY ${opExpr}, ${eqExpr}
            ORDER BY CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN 0 ELSE 1 END,
                     entry_date ASC, id ASC) AS hmr_asc,
          ROW_NUMBER() OVER (PARTITION BY ${opExpr}, ${eqExpr}
            ORDER BY CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN 0 ELSE 1 END,
                     entry_date DESC, id DESC) AS hmr_desc
        FROM diesel_issue_log
        WHERE ${dieselWhere}
      ) t
      GROUP BY ${opExpr}, ${eqExpr}
      ORDER BY ${opExpr}
      LIMIT 2000
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
    sequelize.query(`
      SELECT report_type AS equipment,
             COUNT(*) AS count,
             COALESCE(SUM(duration_minutes), 0) AS minutes
      FROM trip_log
      WHERE ${tripWhere}
      GROUP BY report_type
      ORDER BY COUNT(*) DESC
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
  ]);

  res.json({
    ok: true,
    byOperatorEquipment: byOperatorEquipment.map((r) => ({
      operator: r.operator,
      equipment: r.equipment,
      issues: Number(r.issues) || 0,
      totalLitres: Number(r.totalLitres) || 0,
      hmrFirst: r.hmrFirst == null ? null : Number(r.hmrFirst),
      hmrLast: r.hmrLast == null ? null : Number(r.hmrLast),
      lastSeen: r.lastSeen,
    })),
    breakdownsByEquipment: breakdownsByEquipment.map((r) => ({
      equipment: r.equipment,
      count: Number(r.count) || 0,
      minutes: Number(r.minutes) || 0,
    })),
  });
});
