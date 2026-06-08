const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const app = require("./app");
const sequelize = require("./config/database");
const env = require("./config/env");
require("./models"); // register all models

(async () => {
  try {
    await sequelize.authenticate();
    console.log("[db] MySQL connection OK");

    if (env.AUTO_SYNC) {
      // Only create equipment_log if missing. Don't touch trip_log /
      // diesel_issue_log — those are owned by trip + diesel backends.
      const { EquipmentLog } = require("./models");
      await EquipmentLog.sync({ alter: false });
      console.log("[db] equipment_log model synced");
    }

    app.listen(env.PORT, () => {
      console.log(`[server] listening on http://localhost:${env.PORT}`);
    });
  } catch (err) {
    console.error("[server] failed to start:", err.message);
    process.exit(1);
  }
})();
