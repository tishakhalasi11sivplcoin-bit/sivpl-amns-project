const router = require("express").Router();
const c = require("../controllers/dieselIssueController");

router.get("/", c.list);
router.get("/summary", c.summary);
router.post("/bulk", c.createBulk);
router.delete("/:id", c.remove);

module.exports = router;
