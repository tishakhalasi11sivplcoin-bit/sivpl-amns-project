const router = require("express").Router();
const c = require("../controllers/equipmentLogController");

router.get("/", c.list);
router.get("/consumption-summary", c.consumptionSummary);
router.get("/driver-dashboard", c.driverDashboard);
router.post("/bulk", c.createBulk);

module.exports = router;
