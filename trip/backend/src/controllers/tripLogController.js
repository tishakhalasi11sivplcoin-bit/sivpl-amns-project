const { Op, fn, col, literal } = require("sequelize");
const { TripLog } = require("../models");
const asyncHandler = require("../utils/asyncHandler");

// Generate a batch id grouping all rows of one push together.
function genBatchId() {
  return "b_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
}

// "DD-MM-YYYY" → "YYYY-MM-DD".  Returns null on malformed input.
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

// Range + filter WHERE for entry_date column (DATEONLY).
function buildWhere(q) {
  const where = {};
  if (q.from || q.to) {
    where.entry_date = {};
    if (q.from) where.entry_date[Op.gte] = q.from;
    if (q.to) where.entry_date[Op.lte] = q.to;
  }
  if (q.reportType && q.reportType !== "All") where.report_type = q.reportType;
  if (q.shift && q.shift !== "All") where.shift = q.shift;
  return where;
}

// Camel-case row mapper (matches what the original PG API returned).
function rowToCamel(r) {
  const p = r.get ? r.get({ plain: true }) : r;
  return {
    id: p.id,
    entryDate: p.entry_date,
    dateDisplay: p.date_display,
    startTime: p.start_time,
    stopTime: p.stop_time,
    activity: p.activity,
    subArea: p.sub_area,
    remarks: p.remarks,
    durationMinutes: p.duration_minutes,
    shift: p.shift,
    reportType: p.report_type,
    equipment: p.report_type, // alias used by breakdown views
    batchId: p.batch_id,
  };
}

// ─── POST /api/trip-log/bulk ──────────────────────────────────────────────────
exports.createBulk = asyncHandler(async (req, res) => {
  const rows = Array.isArray(req.body) ? req.body : req.body.rows;
  if (!Array.isArray(rows) || !rows.length) {
    return res.status(400).json({ ok: false, error: "rows[] required" });
  }
  const batchId = req.body.batchId || genBatchId();

  const badDates = [];
  const values = rows.map((r, index) => {
    // Parser sends `date` as DD-MM-YYYY display; or pre-computed entryDate.
    const display = r.date || r.dateDisplay || "";
    const iso = r.entryDate || displayToIso(display);
    if (!iso) badDates.push({ index, date: display });
    return {
      entry_date: iso || "1970-01-01",
      date_display: display || "",
      start_time: r.startTime || "",
      stop_time: r.stopTime || "",
      activity: r.activity || "",
      sub_area: r.subArea || "",
      remarks: r.remarks || "",
      duration_minutes: Number(r.durationMinutes) || 0,
      shift: r.shift || "",
      report_type: r.reportType || "",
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

  const inserted = await TripLog.bulkCreate(values);
  res.status(201).json({ ok: true, inserted: inserted.length, batchId });
});

// ─── GET /api/trip-log ────────────────────────────────────────────────────────
exports.list = asyncHandler(async (req, res) => {
  const where = buildWhere(req.query);
  const rows = await TripLog.findAll({
    where,
    order: [["entry_date", "DESC"], ["start_time", "ASC"]],
    limit: parseInt(req.query.limit || "1000", 10),
  });
  res.json({ ok: true, rows: rows.map(rowToCamel) });
});

// ─── GET /api/trip-log/summary ────────────────────────────────────────────────
// Returns the full reports payload (totals + byActivity + byDate +
// breakdowns/maintenance/idle blocks) matching the original PG contract.
exports.summary = asyncHandler(async (req, res) => {
  const where = buildWhere(req.query);

  // Build an activity-scoped block: rows + byEquipment + byReason + byDate + byShift.
  async function buildBlock(activityName) {
    const scoped = { ...where, activity: activityName };
    const [rows, byEquipment, byReason, byDate, byShift] = await Promise.all([
      TripLog.findAll({
        where: scoped,
        order: [["entry_date", "DESC"], ["start_time", "ASC"]],
        limit: 500,
      }),
      TripLog.findAll({
        where: scoped,
        attributes: [
          ["report_type", "equipment"],
          [fn("COUNT", col("id")), "count"],
          [fn("COALESCE", fn("SUM", col("duration_minutes")), 0), "minutes"],
        ],
        group: ["report_type"],
        order: [[fn("SUM", col("duration_minutes")), "DESC"]],
        raw: true,
      }),
      TripLog.findAll({
        where: scoped,
        attributes: [
          [literal("COALESCE(NULLIF(TRIM(remarks), ''), '(no reason)')"), "reason"],
          [fn("COUNT", col("id")), "count"],
          [fn("COALESCE", fn("SUM", col("duration_minutes")), 0), "minutes"],
        ],
        group: [literal("COALESCE(NULLIF(TRIM(remarks), ''), '(no reason)')")],
        order: [[fn("COUNT", col("id")), "DESC"]],
        raw: true,
      }),
      TripLog.findAll({
        where: scoped,
        attributes: [
          ["entry_date", "entryDate"],
          [fn("COUNT", col("id")), "count"],
          [fn("COALESCE", fn("SUM", col("duration_minutes")), 0), "minutes"],
        ],
        group: ["entry_date"],
        order: [["entry_date", "ASC"]],
        raw: true,
      }),
      TripLog.findAll({
        where: scoped,
        attributes: [
          "shift",
          [fn("COUNT", col("id")), "count"],
          [fn("COALESCE", fn("SUM", col("duration_minutes")), 0), "minutes"],
        ],
        group: ["shift"],
        raw: true,
      }),
    ]);
    const eqRows = byEquipment.map((r) => ({
      equipment: r.equipment,
      count: Number(r.count) || 0,
      minutes: Number(r.minutes) || 0,
    }));
    const totals = eqRows.reduce(
      (acc, r) => ({ count: acc.count + r.count, minutes: acc.minutes + r.minutes }),
      { count: 0, minutes: 0 },
    );
    return {
      totals,
      rows: rows.map(rowToCamel),
      byEquipment: eqRows,
      byReason: byReason.map((r) => ({
        reason: r.reason,
        count: Number(r.count) || 0,
        minutes: Number(r.minutes) || 0,
      })),
      byDate: byDate.map((r) => ({
        entryDate: r.entryDate,
        count: Number(r.count) || 0,
        minutes: Number(r.minutes) || 0,
      })),
      byShift: byShift.map((r) => ({
        shift: r.shift,
        count: Number(r.count) || 0,
        minutes: Number(r.minutes) || 0,
      })),
    };
  }

  const [totalsRow, byDateRows, byActivityRows, byReportTypeRows, byShiftRows,
    breakdowns, maintenance, idle] = await Promise.all([
    TripLog.findOne({
      where,
      attributes: [
        [fn("COUNT", col("id")), "totalRows"],
        [fn("COALESCE", fn("SUM", col("duration_minutes")), 0), "totalMinutes"],
        [fn("COUNT", fn("DISTINCT", col("entry_date"))), "distinctDays"],
      ],
      raw: true,
    }),
    TripLog.findAll({
      where,
      attributes: [
        ["entry_date", "entryDate"],
        [fn("COUNT", col("id")), "rows"],
        [fn("COALESCE", fn("SUM", col("duration_minutes")), 0), "minutes"],
        [literal("COALESCE(SUM(CASE WHEN activity = 'Runing' THEN duration_minutes ELSE 0 END), 0)"), "runingMinutes"],
        [literal("COALESCE(SUM(CASE WHEN activity = 'EOD' THEN duration_minutes ELSE 0 END), 0)"), "eodMinutes"],
      ],
      group: ["entry_date"],
      order: [["entry_date", "ASC"]],
      raw: true,
    }),
    TripLog.findAll({
      where,
      attributes: [
        "activity",
        [fn("COUNT", col("id")), "rows"],
        [fn("COALESCE", fn("SUM", col("duration_minutes")), 0), "minutes"],
      ],
      group: ["activity"],
      order: [[fn("COUNT", col("id")), "DESC"]],
      raw: true,
    }),
    TripLog.findAll({
      where,
      attributes: [
        ["report_type", "reportType"],
        [fn("COUNT", col("id")), "rows"],
        [fn("COALESCE", fn("SUM", col("duration_minutes")), 0), "minutes"],
      ],
      group: ["report_type"],
      order: [[fn("COUNT", col("id")), "DESC"]],
      raw: true,
    }),
    TripLog.findAll({
      where,
      attributes: [
        "shift",
        [fn("COUNT", col("id")), "rows"],
        [fn("COALESCE", fn("SUM", col("duration_minutes")), 0), "minutes"],
      ],
      group: ["shift"],
      order: [[fn("COUNT", col("id")), "DESC"]],
      raw: true,
    }),
    buildBlock("Temporary stop"),
    buildBlock("Maintenance"),
    buildBlock("Non Productive"),
  ]);

  const cast = (rows, fields) => rows.map((r) => {
    const o = { ...r };
    for (const f of fields) o[f] = Number(o[f]) || 0;
    return o;
  });

  res.json({
    ok: true,
    totals: {
      totalRows: Number(totalsRow?.totalRows) || 0,
      totalMinutes: Number(totalsRow?.totalMinutes) || 0,
      distinctDays: Number(totalsRow?.distinctDays) || 0,
    },
    byDate: cast(byDateRows, ["rows", "minutes", "runingMinutes", "eodMinutes"]),
    byActivity: cast(byActivityRows, ["rows", "minutes"]),
    byReportType: cast(byReportTypeRows, ["rows", "minutes"]),
    byShift: cast(byShiftRows, ["rows", "minutes"]),
    breakdowns,
    maintenance,
    idle,
  });
});

// ─── DELETE /api/trip-log/:id ─────────────────────────────────────────────────
exports.remove = asyncHandler(async (req, res) => {
  const n = await TripLog.destroy({ where: { id: req.params.id } });
  res.json({ ok: true, deleted: n });
});
