const { EquipmentCapacity } = require("../models");
const asyncHandler = require("../utils/asyncHandler");

// ─── GET /api/equipment-capacity ───────────────────────────────────────────
exports.list = asyncHandler(async (_req, res) => {
  const rows = await EquipmentCapacity.findAll({
    order: [["equipment", "ASC"]],
    raw: true,
  });
  // Camel-case the column so the frontend doesn't have to adapt.
  res.json({
    ok: true,
    rows: rows.map((r) => ({
      equipment: r.equipment,
      avgQtyPerTrip: Number(r.avg_qty_per_trip) || 0,
      updatedAt: r.updated_at,
    })),
  });
});

// ─── PUT /api/equipment-capacity  body: {equipment, avgQtyPerTrip} ─────────
exports.upsert = asyncHandler(async (req, res) => {
  const equipment = String(req.body.equipment || "").trim();
  const avgQtyPerTrip = Number(req.body.avgQtyPerTrip);
  if (!equipment) {
    return res.status(400).json({ ok: false, error: "equipment is required" });
  }
  if (!Number.isFinite(avgQtyPerTrip) || avgQtyPerTrip < 0) {
    return res.status(400).json({ ok: false, error: "avgQtyPerTrip must be a non-negative number" });
  }

  await EquipmentCapacity.upsert({
    equipment,
    avg_qty_per_trip: avgQtyPerTrip,
    updated_at: new Date(),
  });

  res.json({ ok: true, equipment, avgQtyPerTrip });
});
