const { Sequelize } = require("sequelize");
const env = require("./env");

// One shared Sequelize instance. All models attach to this.
const sequelize = new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
  host: env.DB_HOST,
  port: env.DB_PORT,
  dialect: "mysql",
  logging: env.NODE_ENV === "development" ? console.log : false,
  pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
  define: {
    // Match Postgres defaults: snake_case columns, no auto-prefixed tablename.
    underscored: true,
    freezeTableName: true,
    timestamps: false,
  },
});

module.exports = sequelize;
