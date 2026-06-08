const router = require("express").Router();
router.use("/dispatch-log", require("./dispatchLog.routes"));
module.exports = router;
