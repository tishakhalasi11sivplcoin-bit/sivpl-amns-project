const router = require("express").Router();

router.use("/trip-log", require("./tripLog.routes"));
router.use("/equipment-log", require("./equipmentLog.routes"));
router.use("/equipment-capacity", require("./equipmentCapacity.routes"));
router.use("/hemm-dashboard", require("./hemmDashboard.routes"));

module.exports = router;
