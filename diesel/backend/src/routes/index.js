const router = require("express").Router();
router.use("/diesel-issue", require("./dieselIssue.routes"));
module.exports = router;
