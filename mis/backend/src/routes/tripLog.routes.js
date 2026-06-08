const router = require("express").Router();
const c = require("../controllers/tripLogController");

// GET /api/trip-log/mis-weekly?from=&to=
// GET /api/trip-log/mis-monthly?from=&to=&topN=
router.get("/mis-weekly", c.misWeekly);
router.get("/mis-monthly", c.misMonthly);

module.exports = router;
