// Load env from mysql-mvc/.env regardless of where `node` is invoked from.
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const app = require("./app");
const sequelize = require("./config/database");
const env = require("./config/env");

(async () => {
  try {
    await sequelize.authenticate();
    console.log("[db] MySQL connection OK");

    // Sync models (create tables if missing). In production prefer running
    // migrations explicitly via `npm run db:migrate`.
    if (env.AUTO_SYNC) {
      await sequelize.sync({ alter: false });
      console.log("[db] models synced");
    }

    app.listen(env.PORT, () => {
      console.log(`[server] listening on http://localhost:${env.PORT}`);
    });
  } catch (err) {
    console.error("[server] failed to start:", err.message);
    process.exit(1);
  }
})();
