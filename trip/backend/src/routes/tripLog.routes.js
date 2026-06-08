const router = require("express").Router();
const c = require("../controllers/tripLogController");

// GET    /api/trip-log              list (filters: from, to, shift, reportType)
// GET    /api/trip-log/summary      KPIs + activity rollups
// POST   /api/trip-log/bulk         insert many rows (one batchId)
// DELETE /api/trip-log/:id          remove one row
router.get("/", c.list);
router.get("/summary", c.summary);
router.post("/bulk", c.createBulk);
router.delete("/:id", c.remove);

module.exports = router;
