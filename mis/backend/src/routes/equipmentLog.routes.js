const router = require("express").Router();
const c = require("../controllers/equipmentLogController");

// GET /api/equipment-log/driver-dashboard?from=&to=
router.get("/driver-dashboard", c.driverDashboard);

module.exports = router;
