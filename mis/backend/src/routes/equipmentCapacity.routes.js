const router = require("express").Router();
const c = require("../controllers/equipmentCapacityController");

// GET /api/equipment-capacity         list
// PUT /api/equipment-capacity         upsert {equipment, avgQtyPerTrip}
router.get("/", c.list);
router.put("/", c.upsert);

module.exports = router;
