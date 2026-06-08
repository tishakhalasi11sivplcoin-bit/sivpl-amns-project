const sequelize = require("../config/database");
const { EquipmentLog } = require("../models");
const asyncHandler = require("../utils/asyncHandler");

function genBatchId() {
  return "b_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
}

// "DD/MM/YYYY" or "DD-MM-YYYY" → "YYYY-MM-DD"
function displayToIso(d) {
  if (!d || typeof d !== "string") return null;
  const m = d.trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (!m) return null;
  const day = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const year = parseInt(m[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function nullNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const t = v.trim();
    if (!t || t === "-") return null;
    const n = Number(t.replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function nullInt(v) {
  const n = nullNum(v);
  return n === null ? null : Math.trunc(n);
}

function rowToCamel(r) {
  const p = r.get ? r.get({ plain: true }) : r;
  return {
    id: p.id,
    entryDate: p.entry_date,
    dateDisplay: p.date_display,
    month: p.month,
    shift: p.shift,
    department: p.department,
    filledBy: p.filled_by,
    equipment: p.equipment,
    operator: p.operator,
    openingHmr: p.opening_hmr == null ? null : Number(p.opening_hmr),
    closingHmr: p.closing_hmr == null ? null : Number(p.closing_hmr),
    runningHours: p.running_hours == null ? null : Number(p.running_hours),
    openingKm: p.opening_km == null ? null : Number(p.opening_km),
    closingKm: p.closing_km == null ? null : Number(p.closing_km),
    runningKm: p.running_km == null ? null : Number(p.running_km),
    description: p.description,
    noOfTrips: p.no_of_trips,
    remarks: p.remarks,
    batchId: p.batch_id,
  };
}

function buildWhereSql(q) {
  const conds = ["1=1"];
  const repl = {};
  if (q.from) { conds.push("entry_date >= :from"); repl.from = q.from; }
  if (q.to) { conds.push("entry_date <= :to"); repl.to = q.to; }
  if (q.shift && q.shift !== "All") { conds.push("shift = :shift"); repl.shift = q.shift; }
  if (q.department && q.department !== "All") { conds.push("department = :dept"); repl.dept = q.department; }
  if (q.equipment) { conds.push("equipment = :eq"); repl.eq = q.equipment; }
  return { where: conds.join(" AND "), repl };
}

// ─── POST /api/equipment-log/bulk ─────────────────────────────────────────────
exports.createBulk = asyncHandler(async (req, res) => {
  const rows = Array.isArray(req.body) ? req.body : req.body.rows;
  if (!Array.isArray(rows) || !rows.length) {
    return res.status(400).json({ ok: false, error: "rows[] required" });
  }
  const batchId = req.body.batchId || genBatchId();

  const badDates = [];
  const values = rows.map((r, index) => {
    const iso = r.entryDate || displayToIso(r.date || r.dateDisplay);
    if (!iso) badDates.push({ index, date: r.date });
    return {
      entry_date: iso || "1970-01-01",
      date_display: r.date || r.dateDisplay || "",
      month: r.month || "",
      shift: r.shift || "",
      department: r.department || "",
      filled_by: r.filledBy || "",
      equipment: r.equipment || "",
      operator: r.operator || "",
      opening_hmr: nullNum(r.openingHmr),
      closing_hmr: nullNum(r.closingHmr),
      running_hours: nullNum(r.runningHours),
      opening_km: nullNum(r.openingKm),
      closing_km: nullNum(r.closingKm),
      running_km: nullNum(r.runningKm),
      description: r.description || "",
      no_of_trips: nullInt(r.noOfTrips),
      remarks: r.remarks || "",
      batch_id: batchId,
    };
  });

  if (badDates.length > 0) {
    return res.status(400).json({
      ok: false,
      error: `Invalid date format on ${badDates.length} row(s). Expected DD/MM/YYYY.`,
      badDates,
    });
  }

  const inserted = await EquipmentLog.bulkCreate(values);
  res.status(201).json({ ok: true, inserted: inserted.length, batchId });
});

// ─── GET /api/equipment-log ───────────────────────────────────────────────────
exports.list = asyncHandler(async (req, res) => {
  const { where, repl } = buildWhereSql(req.query);
  const limit = Math.min(parseInt(req.query.limit || "1000", 10), 5000);
  const rows = await sequelize.query(
    `SELECT * FROM equipment_log WHERE ${where}
     ORDER BY entry_date DESC, id ASC LIMIT ${limit}`,
    { replacements: repl, type: sequelize.QueryTypes.SELECT }
  );
  // rows are plain objects with snake_case keys; convert.
  res.json({ ok: true, rows: rows.map(rowToCamel) });
});

// ─── GET /api/equipment-log/consumption-summary ───────────────────────────────
// Per-equipment: first opening HMR/KM + last closing HMR/KM (chronological).
// Uses MySQL 8 window functions for the chronological picks.
exports.consumptionSummary = asyncHandler(async (req, res) => {
  const { where, repl } = buildWhereSql(req.query);
  const eqExpr = "COALESCE(NULLIF(TRIM(equipment), ''), '(no equipment)')";

  const sql = `
    SELECT
      ${eqExpr} AS equipment,
      COUNT(*) AS entries,
      COUNT(DISTINCT entry_date) AS distinctDays,
      MAX(CASE WHEN oh_asc = 1 THEN opening_hmr END) AS openingHmrFirst,
      MAX(CASE WHEN ch_desc = 1 THEN closing_hmr END) AS closingHmrLast,
      MAX(CASE WHEN ok_asc = 1 THEN opening_km END) AS openingKmFirst,
      MAX(CASE WHEN ck_desc = 1 THEN closing_km END) AS closingKmLast,
      SUM(running_hours) AS sumRunningHours,
      SUM(running_km) AS sumRunningKm,
      MAX(entry_date) AS lastSeen
    FROM (
      SELECT *,
        CASE WHEN opening_hmr IS NOT NULL AND opening_hmr > 0 THEN
          ROW_NUMBER() OVER (PARTITION BY ${eqExpr}
            ORDER BY CASE WHEN opening_hmr > 0 THEN 0 ELSE 1 END,
                     entry_date ASC, id ASC)
        END AS oh_asc,
        CASE WHEN closing_hmr IS NOT NULL AND closing_hmr > 0 THEN
          ROW_NUMBER() OVER (PARTITION BY ${eqExpr}
            ORDER BY CASE WHEN closing_hmr > 0 THEN 0 ELSE 1 END,
                     entry_date DESC, id DESC)
        END AS ch_desc,
        CASE WHEN opening_km IS NOT NULL AND opening_km > 0 THEN
          ROW_NUMBER() OVER (PARTITION BY ${eqExpr}
            ORDER BY CASE WHEN opening_km > 0 THEN 0 ELSE 1 END,
                     entry_date ASC, id ASC)
        END AS ok_asc,
        CASE WHEN closing_km IS NOT NULL AND closing_km > 0 THEN
          ROW_NUMBER() OVER (PARTITION BY ${eqExpr}
            ORDER BY CASE WHEN closing_km > 0 THEN 0 ELSE 1 END,
                     entry_date DESC, id DESC)
        END AS ck_desc
      FROM equipment_log
      WHERE ${where}
    ) t
    GROUP BY ${eqExpr}
    ORDER BY ${eqExpr}
    LIMIT 500
  `;
  const rows = await sequelize.query(sql, { replacements: repl, type: sequelize.QueryTypes.SELECT });
  const byEquipment = rows.map((r) => ({
    equipment: r.equipment,
    entries: Number(r.entries) || 0,
    distinctDays: Number(r.distinctDays) || 0,
    openingHmrFirst: r.openingHmrFirst == null ? null : Number(r.openingHmrFirst),
    closingHmrLast: r.closingHmrLast == null ? null : Number(r.closingHmrLast),
    openingKmFirst: r.openingKmFirst == null ? null : Number(r.openingKmFirst),
    closingKmLast: r.closingKmLast == null ? null : Number(r.closingKmLast),
    sumRunningHours: r.sumRunningHours == null ? null : Number(r.sumRunningHours),
    sumRunningKm: r.sumRunningKm == null ? null : Number(r.sumRunningKm),
    lastSeen: r.lastSeen,
  }));
  res.json({ ok: true, byEquipment });
});

// ─── GET /api/equipment-log/driver-dashboard ──────────────────────────────────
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
