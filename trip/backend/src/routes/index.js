const router = require("express").Router();
router.use("/trip-log", require("./tripLog.routes"));
module.exports = router;
