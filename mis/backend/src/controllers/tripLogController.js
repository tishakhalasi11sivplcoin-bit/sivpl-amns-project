const { sequelize } = require("../models");
const asyncHandler = require("../utils/asyncHandler");

// MIS Weekly / Monthly cross-tabs over trip_log. Activity "EOD" is coalesced
// to "Idle" at SQL layer so the UI only sees the canonical MIS terminology.

const PINNED = ["Primary", "Secondary", "Jaw", "BPU Jaw Crusher", "BPU"];
function pinnedSort(a, b) {
  const ai = PINNED.indexOf(a.reportType);
  const bi = PINNED.indexOf(b.reportType);
  if (ai === -1 && bi === -1) return a.reportType.localeCompare(b.reportType);
  if (ai === -1) return 1;
  if (bi === -1) return -1;
  return ai - bi;
}

// Inclusive calendar-day count between two YYYY-MM-DD strings.
function calendarDaysBetween(from, to) {
  const fromMs = Date.parse(from + "T00:00:00Z");
  const toMs = Date.parse(to + "T00:00:00Z");
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 1;
  return Math.max(1, Math.round((toMs - fromMs) / (24 * 3600 * 1000)) + 1);
}

// ─── GET /api/trip-log/mis-weekly?from=&to= ────────────────────────────────
exports.misWeekly = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) {
    return res.status(400).json({ ok: false, error: "from and to (YYYY-MM-DD) are required" });
  }

  const activityExpr =
    "CASE WHEN activity = 'EOD' THEN 'Idle' ELSE activity END";

  const rows = await sequelize.query(
    `SELECT report_type AS reportType,
            ${activityExpr} AS activity,
            COALESCE(SUM(duration_minutes), 0) AS minutes
     FROM trip_log
     WHERE entry_date >= :from AND entry_date <= :to
     GROUP BY report_type, ${activityExpr}`,
    { replacements: { from, to }, type: sequelize.QueryTypes.SELECT }
  );

  const dataDaysRow = await sequelize.query(
    `SELECT COUNT(DISTINCT entry_date) AS d
     FROM trip_log
     WHERE entry_date >= :from AND entry_date <= :to`,
    { replacements: { from, to }, type: sequelize.QueryTypes.SELECT }
  );
  const dataDays = Number(dataDaysRow[0]?.d) || 0;
  const calendarDays = calendarDaysBetween(from, to);

  const buckets = new Map();
  for (const r of rows) {
    const list = buckets.get(r.reportType) || [];
    list.push({ activity: r.activity, minutes: Number(r.minutes) || 0 });
    buckets.set(r.reportType, list);
  }
  const byReportType = Array.from(buckets.entries())
    .map(([reportType, activities]) => {
      const grandTotal = activities.reduce((s, a) => s + a.minutes, 0);
      activities.sort((a, b) => a.activity.localeCompare(b.activity));
      return { reportType, activities, grandTotal };
    })
    .sort(pinnedSort);

  res.json({ ok: true, from, to, dataDays, calendarDays, byReportType });
});

// ─── GET /api/trip-log/mis-monthly?from=&to=&topN=10 ────────────────────────
exports.misMonthly = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const topN = Math.min(50, Math.max(1, parseInt(req.query.topN || "10", 10)));
  if (!from || !to) {
    return res.status(400).json({ ok: false, error: "from and to (YYYY-MM-DD) are required" });
  }

  const activityExpr =
    "CASE WHEN activity = 'EOD' THEN 'Idle' ELSE activity END";

  // Productivity cross-tab (same as weekly)
  const activityRows = await sequelize.query(
    `SELECT report_type AS reportType,
            ${activityExpr} AS activity,
            COALESCE(SUM(duration_minutes), 0) AS minutes
     FROM trip_log
     WHERE entry_date >= :from AND entry_date <= :to
     GROUP BY report_type, ${activityExpr}`,
    { replacements: { from, to }, type: sequelize.QueryTypes.SELECT }
  );

  // Top reasons (non-Runing rows grouped by remarks → sub_area → '(no remark)')
  const descExpr = `COALESCE(
      NULLIF(TRIM(remarks), ''),
      NULLIF(TRIM(sub_area), ''),
      '(no remark)'
    )`;
  const reasonRows = await sequelize.query(
    `SELECT report_type AS reportType,
            ${descExpr} AS description,
            COALESCE(SUM(duration_minutes), 0) AS minutes,
            COUNT(*) AS rows
     FROM trip_log
     WHERE entry_date >= :from AND entry_date <= :to
       AND activity <> 'Runing'
     GROUP BY report_type, ${descExpr}`,
    { replacements: { from, to }, type: sequelize.QueryTypes.SELECT }
  );

  const calendarDays = calendarDaysBetween(from, to);

  const buckets = new Map();
  function getBucket(rt) {
    let b = buckets.get(rt);
    if (!b) {
      b = { reportType: rt, activities: [], grandTotal: 0, topReasons: [], reasonsTotal: 0 };
      buckets.set(rt, b);
    }
    return b;
  }
  for (const r of activityRows) {
    const b = getBucket(r.reportType);
    const m = Number(r.minutes) || 0;
    b.activities.push({ activity: r.activity, minutes: m });
    b.grandTotal += m;
  }

  const reasonsByType = new Map();
  for (const r of reasonRows) {
    const arr = reasonsByType.get(r.reportType) || [];
    arr.push({
      description: r.description,
      minutes: Number(r.minutes) || 0,
      rows: Number(r.rows) || 0,
    });
    reasonsByType.set(r.reportType, arr);
  }
  for (const [rt, arr] of reasonsByType.entries()) {
    const b = getBucket(rt);
    const total = arr.reduce((s, x) => s + x.minutes, 0);
    b.reasonsTotal = total;
    arr.sort((a, b2) => b2.minutes - a.minutes);
    b.topReasons = arr.slice(0, topN).map((x) => ({
      ...x,
      pct: total > 0 ? (x.minutes / total) * 100 : 0,
      perDayHrs: x.minutes / (60 * calendarDays),
    }));
  }

  const byReportType = Array.from(buckets.values())
    .map((b) => {
      b.activities.sort((a, b2) => a.activity.localeCompare(b2.activity));
      return b;
    })
    .sort(pinnedSort);

  res.json({ ok: true, from, to, calendarDays, topN, byReportType });
});
