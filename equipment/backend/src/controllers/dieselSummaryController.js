const sequelize = require("../config/database");
const asyncHandler = require("../utils/asyncHandler");

// ─── GET /api/diesel-issue/summary ────────────────────────────────────────────
// Mirror of the diesel-backend summary route — included here so the
// OperatorDieselReport page in this artifact works without needing the
// diesel backend to also be running.
exports.summary = asyncHandler(async (req, res) => {
  const conds = ["1=1"]; const repl = {};
  if (req.query.from) { conds.push("entry_date >= :from"); repl.from = req.query.from; }
  if (req.query.to) { conds.push("entry_date <= :to"); repl.to = req.query.to; }
  if (req.query.shift && req.query.shift !== "All") {
    conds.push("shift = :shift"); repl.shift = req.query.shift;
  }
  const W = conds.join(" AND ");

  const eqExpr = "COALESCE(NULLIF(TRIM(equipment), ''), '(no equipment)')";
  const opExpr = "COALESCE(NULLIF(TRIM(operator), ''), '(no operator)')";

  const [totals, byEquipmentBase, byEquipmentReadings, byDate,
    byOperatorEquipmentBase, byOperatorEquipmentReadings] = await Promise.all([
    sequelize.query(`
      SELECT
        COUNT(*) AS totalIssues,
        COALESCE(SUM(qty_litres), 0) AS totalLitres,
        COUNT(DISTINCT entry_date) AS distinctDays,
        COUNT(DISTINCT NULLIF(TRIM(equipment), '')) AS distinctEquipment,
        COUNT(DISTINCT NULLIF(TRIM(operator), '')) AS distinctOperators
      FROM diesel_issue_log WHERE ${W}
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
    sequelize.query(`
      SELECT
        ${eqExpr} AS equipment,
        COUNT(*) AS issues,
        COALESCE(SUM(qty_litres), 0) AS totalLitres,
        COUNT(DISTINCT NULLIF(TRIM(operator), '')) AS distinctOperators,
        MAX(entry_date) AS lastSeen
      FROM diesel_issue_log WHERE ${W}
      GROUP BY ${eqExpr}
      ORDER BY COALESCE(SUM(qty_litres), 0) DESC
      LIMIT 500
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
    sequelize.query(`
      SELECT
        ${eqExpr} AS equipment,
        MAX(CASE WHEN km_asc = 1 THEN km_reading END) AS km_first,
        MAX(CASE WHEN km_desc = 1 THEN km_reading END) AS km_last,
        MAX(CASE WHEN hmr_asc = 1 THEN hmr_reading END) AS hmr_first,
        MAX(CASE WHEN hmr_desc = 1 THEN hmr_reading END) AS hmr_last
      FROM (
        SELECT *,
          ROW_NUMBER() OVER (PARTITION BY ${eqExpr}
            ORDER BY CASE WHEN km_reading IS NOT NULL AND km_reading > 0 THEN 0 ELSE 1 END,
                     entry_date ASC, id ASC) AS km_asc,
          ROW_NUMBER() OVER (PARTITION BY ${eqExpr}
            ORDER BY CASE WHEN km_reading IS NOT NULL AND km_reading > 0 THEN 0 ELSE 1 END,
                     entry_date DESC, id DESC) AS km_desc,
          ROW_NUMBER() OVER (PARTITION BY ${eqExpr}
            ORDER BY CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN 0 ELSE 1 END,
                     entry_date ASC, id ASC) AS hmr_asc,
          ROW_NUMBER() OVER (PARTITION BY ${eqExpr}
            ORDER BY CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN 0 ELSE 1 END,
                     entry_date DESC, id DESC) AS hmr_desc
        FROM diesel_issue_log
        WHERE ${W}
      ) t
      GROUP BY ${eqExpr}
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
    sequelize.query(`
      SELECT entry_date AS entryDate,
        COUNT(*) AS issues,
        COALESCE(SUM(qty_litres), 0) AS totalLitres
      FROM diesel_issue_log WHERE ${W}
      GROUP BY entry_date ORDER BY entry_date ASC
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
    sequelize.query(`
      SELECT
        ${opExpr} AS operator, ${eqExpr} AS equipment,
        COUNT(*) AS issues,
        COALESCE(SUM(qty_litres), 0) AS totalLitres,
        MAX(entry_date) AS lastSeen
      FROM diesel_issue_log WHERE ${W}
      GROUP BY ${opExpr}, ${eqExpr}
      ORDER BY ${opExpr}, COALESCE(SUM(qty_litres), 0) DESC
      LIMIT 2000
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
    sequelize.query(`
      SELECT
        ${opExpr} AS operator, ${eqExpr} AS equipment,
        MAX(CASE WHEN km_asc = 1 THEN km_reading END) AS km_first,
        MAX(CASE WHEN km_desc = 1 THEN km_reading END) AS km_last,
        MAX(CASE WHEN hmr_asc = 1 THEN hmr_reading END) AS hmr_first,
        MAX(CASE WHEN hmr_desc = 1 THEN hmr_reading END) AS hmr_last
      FROM (
        SELECT *,
          ROW_NUMBER() OVER (PARTITION BY ${opExpr}, ${eqExpr}
            ORDER BY CASE WHEN km_reading IS NOT NULL AND km_reading > 0 THEN 0 ELSE 1 END,
                     entry_date ASC, id ASC) AS km_asc,
          ROW_NUMBER() OVER (PARTITION BY ${opExpr}, ${eqExpr}
            ORDER BY CASE WHEN km_reading IS NOT NULL AND km_reading > 0 THEN 0 ELSE 1 END,
                     entry_date DESC, id DESC) AS km_desc,
          ROW_NUMBER() OVER (PARTITION BY ${opExpr}, ${eqExpr}
            ORDER BY CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN 0 ELSE 1 END,
                     entry_date ASC, id ASC) AS hmr_asc,
          ROW_NUMBER() OVER (PARTITION BY ${opExpr}, ${eqExpr}
            ORDER BY CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN 0 ELSE 1 END,
                     entry_date DESC, id DESC) AS hmr_desc
        FROM diesel_issue_log
        WHERE ${W}
      ) t
      GROUP BY ${opExpr}, ${eqExpr}
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
  ]);

  const readByEq = new Map();
  for (const r of byEquipmentReadings) readByEq.set(r.equipment, r);
  const byEquipment = byEquipmentBase.map((r) => {
    const rd = readByEq.get(r.equipment) || {};
    return {
      equipment: r.equipment,
      issues: Number(r.issues) || 0,
      totalLitres: Number(r.totalLitres) || 0,
      distinctOperators: Number(r.distinctOperators) || 0,
      lastSeen: r.lastSeen,
      kmFirst: rd.km_first == null ? null : Number(rd.km_first),
      kmLast: rd.km_last == null ? null : Number(rd.km_last),
      hmrFirst: rd.hmr_first == null ? null : Number(rd.hmr_first),
      hmrLast: rd.hmr_last == null ? null : Number(rd.hmr_last),
    };
  });

  const readByOpEq = new Map();
  for (const r of byOperatorEquipmentReadings) {
    readByOpEq.set(`${r.operator}||${r.equipment}`, r);
  }
  const byOperatorEquipment = byOperatorEquipmentBase.map((r) => {
    const rd = readByOpEq.get(`${r.operator}||${r.equipment}`) || {};
    return {
      operator: r.operator,
      equipment: r.equipment,
      issues: Number(r.issues) || 0,
      totalLitres: Number(r.totalLitres) || 0,
      lastSeen: r.lastSeen,
      kmFirst: rd.km_first == null ? null : Number(rd.km_first),
      kmLast: rd.km_last == null ? null : Number(rd.km_last),
      hmrFirst: rd.hmr_first == null ? null : Number(rd.hmr_first),
      hmrLast: rd.hmr_last == null ? null : Number(rd.hmr_last),
    };
  });

  const t = totals[0] || {};
  res.json({
    ok: true,
    totals: {
      totalIssues: Number(t.totalIssues) || 0,
      totalLitres: Number(t.totalLitres) || 0,
      distinctDays: Number(t.distinctDays) || 0,
      distinctEquipment: Number(t.distinctEquipment) || 0,
      distinctOperators: Number(t.distinctOperators) || 0,
    },
    byEquipment,
    byDate: byDate.map((r) => ({
      entryDate: r.entryDate,
      issues: Number(r.issues) || 0,
      totalLitres: Number(r.totalLitres) || 0,
    })),
    byOperatorEquipment,
  });
});
