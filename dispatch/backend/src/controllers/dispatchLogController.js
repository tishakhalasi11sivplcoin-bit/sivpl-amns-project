const { Op, fn, col, literal } = require("sequelize");
const { DispatchLog } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const { dateRangeWhere } = require("../utils/dateRange");

function genBatchId() {
  return "b_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
}

exports.list = asyncHandler(async (req, res) => {
  const where = dateRangeWhere(req.query);
  if (req.query.shift) where.shift = req.query.shift;
  if (req.query.destination) where.destination = req.query.destination;
  const rows = await DispatchLog.findAll({
    where,
    order: [["entry_date", "ASC"], ["time", "ASC"]],
    limit: parseInt(req.query.limit || "5000", 10),
  });
  res.json(rows);
});

exports.summary = asyncHandler(async (req, res) => {
  const where = dateRangeWhere(req.query);
  // Apply the same secondary filters the list() endpoint honours so KPI
  // tiles and grouped tables stay in sync with the rows the user sees.
  if (req.query.shift) where.shift = req.query.shift;
  if (req.query.destination) where.destination = req.query.destination;

  const totals = await DispatchLog.findOne({
    where,
    attributes: [
      [fn("COUNT", col("id")), "totalTrips"],
      [fn("AVG", col("time_taken_min")), "avgTatMin"],
      [literal("SUM(CASE WHEN time_taken_min IS NULL THEN 1 ELSE 0 END)"), "eodRows"],
    ],
    raw: true,
  });

  const byArea = await DispatchLog.findAll({
    where,
    attributes: [
      "destination",
      [fn("COUNT", col("id")), "trips"],
      [fn("AVG", col("time_taken_min")), "avgTatMin"],
    ],
    group: ["destination"],
    order: [[fn("COUNT", col("id")), "DESC"]],
    raw: true,
  });

  const byDate = await DispatchLog.findAll({
    where,
    attributes: ["entry_date", [fn("COUNT", col("id")), "trips"]],
    group: ["entry_date"],
    order: [["entry_date", "ASC"]],
    raw: true,
  });

  const byShift = await DispatchLog.findAll({
    where,
    attributes: [
      "shift",
      [fn("COUNT", col("id")), "trips"],
      [fn("AVG", col("time_taken_min")), "avgTatMin"],
    ],
    group: ["shift"],
    raw: true,
  });

  const byVehicle = await DispatchLog.findAll({
    where,
    attributes: [
      "vehicle_no",
      [fn("COUNT", col("id")), "trips"],
      [fn("AVG", col("time_taken_min")), "avgTatMin"],
    ],
    group: ["vehicle_no"],
    order: [[fn("COUNT", col("id")), "DESC"]],
    limit: 50,
    raw: true,
  });

  const byDriver = await DispatchLog.findAll({
    where,
    attributes: [
      "driver_name",
      [fn("COUNT", col("id")), "trips"],
      [fn("AVG", col("time_taken_min")), "avgTatMin"],
    ],
    group: ["driver_name"],
    order: [[fn("COUNT", col("id")), "DESC"]],
    limit: 50,
    raw: true,
  });

  res.json({ totals, byArea, byDate, byShift, byVehicle, byDriver });
});

exports.createBulk = asyncHandler(async (req, res) => {
  const rows = Array.isArray(req.body) ? req.body : req.body.rows;
  if (!Array.isArray(rows) || !rows.length) {
    return res.status(400).json({ error: "rows[] required" });
  }
  const batchId = req.body.batchId || genBatchId();
  const stamped = rows.map((r) => ({ ...r, batch_id: batchId }));
  const inserted = await DispatchLog.bulkCreate(stamped, { validate: true });
  res.status(201).json({ batchId, inserted: inserted.length });
});

exports.remove = asyncHandler(async (req, res) => {
  const n = await DispatchLog.destroy({ where: { id: req.params.id } });
  res.json({ deleted: n });
});
