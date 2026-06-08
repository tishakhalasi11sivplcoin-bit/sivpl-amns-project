const router = require("express").Router();
const c = require("../controllers/hemmDashboardController");

// GET /api/hemm-dashboard?from=&to=
router.get("/", c.hemmDashboard);

module.exports = router;
