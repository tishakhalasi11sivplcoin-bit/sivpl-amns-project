const { Op, fn, col, literal } = require("sequelize");
const sequelize = require("../config/database");
const { DieselIssueLog } = require("../models");
const asyncHandler = require("../utils/asyncHandler");

function genBatchId() {
  return "b_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
}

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

function num(v) {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const t = v.trim();
    if (!t) return 0;
    const n = Number(t.replace(/,/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function nullNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const t = v.trim();
    if (!t) return null;
    const n = Number(t.replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function buildWhere(q) {
  const where = {};
  if (q.from || q.to) {
    where.entry_date = {};
    if (q.from) where.entry_date[Op.gte] = q.from;
    if (q.to) where.entry_date[Op.lte] = q.to;
  }
  if (q.shift && q.shift !== "All") where.shift = q.shift;
  if (q.equipment) where.equipment = q.equipment;
  return where;
}

function rowToCamel(r) {
  const p = r.get ? r.get({ plain: true }) : r;
  return {
    id: p.id,
    entryDate: p.entry_date,
    dateDisplay: p.date_display,
    shift: p.shift,
    filledBy: p.filled_by,
    equipment: p.equipment,
    operator: p.operator,
    qtyLitres: Number(p.qty_litres) || 0,
    kmReading: p.km_reading == null ? null : Number(p.km_reading),
    hmrReading: p.hmr_reading == null ? null : Number(p.hmr_reading),
    slipSrNo: p.slip_sr_no,
    issuedBy: p.issued_by,
    remarks: p.remarks,
    kmPhotoUrl: p.km_photo_url,
    hmrPhotoUrl: p.hmr_photo_url,
    slipPhotoUrl: p.slip_photo_url,
    batchId: p.batch_id,
  };
}

// ─── POST /api/diesel-issue/bulk ──────────────────────────────────────────────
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
      shift: r.shift || "",
      filled_by: r.filledBy || "",
      equipment: r.equipment || "",
      operator: r.operator || "",
      qty_litres: num(r.qtyLitres),
      km_reading: nullNum(r.kmReading),
      hmr_reading: nullNum(r.hmrReading),
      slip_sr_no: r.slipSrNo || "",
      issued_by: r.issuedBy || "",
      remarks: r.remarks || "",
      km_photo_url: r.kmPhotoUrl || null,
      hmr_photo_url: r.hmrPhotoUrl || null,
      slip_photo_url: r.slipPhotoUrl || null,
      batch_id: batchId,
    };
  });

  if (badDates.length > 0) {
    return res.status(400).json({
      ok: false,
      error: `Invalid date format on ${badDates.length} row(s). Expected DD-MM-YYYY.`,
      badDates,
    });
  }

  const inserted = await DieselIssueLog.bulkCreate(values);
  res.status(201).json({ ok: true, inserted: inserted.length, batchId });
});

// ─── GET /api/diesel-issue ────────────────────────────────────────────────────
exports.list = asyncHandler(async (req, res) => {
  const where = buildWhere(req.query);
  const rows = await DieselIssueLog.findAll({
    where,
    order: [["entry_date", "DESC"], ["id", "ASC"]],
    limit: parseInt(req.query.limit || "1000", 10),
  });
  res.json({ ok: true, rows: rows.map(rowToCamel) });
});

// ─── GET /api/diesel-issue/summary ────────────────────────────────────────────
// Per-equipment KMPL / L/hr. MySQL doesn't have `array_agg ... FILTER`, so we
// use ROW_NUMBER() window functions to pick chronological first/last readings.
exports.summary = asyncHandler(async (req, res) => {
  const where = buildWhere(req.query);

  // Build a WHERE-clause SQL fragment + replacements for raw queries.
  const conds = ["1=1"];
  const repl = {};
  if (req.query.from) { conds.push("entry_date >= :from"); repl.from = req.query.from; }
  if (req.query.to) { conds.push("entry_date <= :to"); repl.to = req.query.to; }
  if (req.query.shift && req.query.shift !== "All") { conds.push("shift = :shift"); repl.shift = req.query.shift; }
  const W = conds.join(" AND ");

  // Helper: chronological first/last reading per group via ROW_NUMBER.
  // Returns rows keyed by group columns with km/hmr first/last values.
  function readingsBlock(groupExpr, alias) {
    return `
      SELECT
        ${groupExpr} AS ${alias},
        MAX(CASE WHEN km_asc  = 1 THEN km_reading  END) AS km_first,
        MAX(CASE WHEN km_desc = 1 THEN km_reading  END) AS km_last,
        MAX(CASE WHEN hmr_asc  = 1 THEN hmr_reading END) AS hmr_first,
        MAX(CASE WHEN hmr_desc = 1 THEN hmr_reading END) AS hmr_last
      FROM (
        SELECT *,
          CASE WHEN km_reading IS NOT NULL AND km_reading > 0 THEN
            ROW_NUMBER() OVER (PARTITION BY ${groupExpr}
              ORDER BY CASE WHEN km_reading IS NOT NULL AND km_reading > 0 THEN 0 ELSE 1 END,
                       entry_date ASC, id ASC)
          END AS km_asc,
          CASE WHEN km_reading IS NOT NULL AND km_reading > 0 THEN
            ROW_NUMBER() OVER (PARTITION BY ${groupExpr}
              ORDER BY CASE WHEN km_reading IS NOT NULL AND km_reading > 0 THEN 0 ELSE 1 END,
                       entry_date DESC, id DESC)
          END AS km_desc,
          CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN
            ROW_NUMBER() OVER (PARTITION BY ${groupExpr}
              ORDER BY CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN 0 ELSE 1 END,
                       entry_date ASC, id ASC)
          END AS hmr_asc,
          CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN
            ROW_NUMBER() OVER (PARTITION BY ${groupExpr}
              ORDER BY CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN 0 ELSE 1 END,
                       entry_date DESC, id DESC)
          END AS hmr_desc
        FROM diesel_issue_log
        WHERE ${W}
      ) t
      GROUP BY ${groupExpr}
    `;
  }

  const equipExpr = "COALESCE(NULLIF(TRIM(equipment), ''), '(no equipment)')";
  const operExpr = "COALESCE(NULLIF(TRIM(operator), ''), '(no operator)')";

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
        ${equipExpr} AS equipment,
        COUNT(*) AS issues,
        COALESCE(SUM(qty_litres), 0) AS totalLitres,
        COUNT(DISTINCT NULLIF(TRIM(operator), '')) AS distinctOperators,
        MAX(entry_date) AS lastSeen
      FROM diesel_issue_log WHERE ${W}
      GROUP BY ${equipExpr}
      ORDER BY COALESCE(SUM(qty_litres), 0) DESC
      LIMIT 500
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
    sequelize.query(readingsBlock(equipExpr, "equipment"),
      { replacements: repl, type: sequelize.QueryTypes.SELECT }),
    sequelize.query(`
      SELECT entry_date AS entryDate,
        COUNT(*) AS issues,
        COALESCE(SUM(qty_litres), 0) AS totalLitres
      FROM diesel_issue_log WHERE ${W}
      GROUP BY entry_date ORDER BY entry_date ASC
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
    sequelize.query(`
      SELECT
        ${operExpr} AS operator,
        ${equipExpr} AS equipment,
        COUNT(*) AS issues,
        COALESCE(SUM(qty_litres), 0) AS totalLitres,
        MAX(entry_date) AS lastSeen
      FROM diesel_issue_log WHERE ${W}
      GROUP BY ${operExpr}, ${equipExpr}
      ORDER BY ${operExpr}, COALESCE(SUM(qty_litres), 0) DESC
      LIMIT 2000
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
    sequelize.query(`
      SELECT
        ${operExpr} AS operator,
        ${equipExpr} AS equipment,
        MAX(CASE WHEN km_asc  = 1 THEN km_reading  END) AS km_first,
        MAX(CASE WHEN km_desc = 1 THEN km_reading  END) AS km_last,
        MAX(CASE WHEN hmr_asc  = 1 THEN hmr_reading END) AS hmr_first,
        MAX(CASE WHEN hmr_desc = 1 THEN hmr_reading END) AS hmr_last
      FROM (
        SELECT *,
          ROW_NUMBER() OVER (PARTITION BY ${operExpr}, ${equipExpr}
            ORDER BY CASE WHEN km_reading IS NOT NULL AND km_reading > 0 THEN 0 ELSE 1 END,
                     entry_date ASC, id ASC) AS km_asc,
          ROW_NUMBER() OVER (PARTITION BY ${operExpr}, ${equipExpr}
            ORDER BY CASE WHEN km_reading IS NOT NULL AND km_reading > 0 THEN 0 ELSE 1 END,
                     entry_date DESC, id DESC) AS km_desc,
          ROW_NUMBER() OVER (PARTITION BY ${operExpr}, ${equipExpr}
            ORDER BY CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN 0 ELSE 1 END,
                     entry_date ASC, id ASC) AS hmr_asc,
          ROW_NUMBER() OVER (PARTITION BY ${operExpr}, ${equipExpr}
            ORDER BY CASE WHEN hmr_reading IS NOT NULL AND hmr_reading > 0 THEN 0 ELSE 1 END,
                     entry_date DESC, id DESC) AS hmr_desc
        FROM diesel_issue_log
        WHERE ${W}
      ) t
      GROUP BY ${operExpr}, ${equipExpr}
    `, { replacements: repl, type: sequelize.QueryTypes.SELECT }),
  ]);

  // Merge base aggregates with readings (joined by equipment name).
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

// ─── DELETE /api/diesel-issue/:id ─────────────────────────────────────────────
exports.remove = asyncHandler(async (req, res) => {
  const n = await DieselIssueLog.destroy({ where: { id: req.params.id } });
  res.json({ ok: true, deleted: n });
});
