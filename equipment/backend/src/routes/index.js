const router = require("express").Router();
const reports = require("../controllers/reportsController");
const dieselSummary = require("../controllers/dieselSummaryController");

router.use("/equipment-log", require("./equipmentLog.routes"));
router.get("/reports/driver-breakdown", reports.driverBreakdown);
router.get("/diesel-issue/summary", dieselSummary.summary);

module.exports = router;
