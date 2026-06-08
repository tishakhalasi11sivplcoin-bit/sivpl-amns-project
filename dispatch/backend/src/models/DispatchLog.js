const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// Dispatch log — one row per dispatch trip.
// Nullability + defaults mirror lib/db/src/schema/dispatch-log.ts.
const DispatchLog = sequelize.define("dispatch_log", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  entry_date: { type: DataTypes.DATEONLY, allowNull: false },
  date_display: { type: DataTypes.STRING(32), allowNull: false },
  shift: { type: DataTypes.STRING(64), allowNull: false },
  time: { type: DataTypes.STRING(16), allowNull: false },
  trip_no: { type: DataTypes.STRING(32), allowNull: false, defaultValue: "" },
  vehicle_no: { type: DataTypes.STRING(64), allowNull: false, defaultValue: "" },
  material_size: { type: DataTypes.STRING(64), allowNull: false, defaultValue: "" },
  destination: { type: DataTypes.STRING(128), allowNull: false, defaultValue: "" },
  remarks: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
  next_trip_time: { type: DataTypes.STRING(16), allowNull: false, defaultValue: "" },
  // TAT in minutes — nullable: last trip per vehicle has no next-trip.
  time_taken_min: { type: DataTypes.INTEGER, allowNull: true },
  driver_name: { type: DataTypes.STRING(128), allowNull: false, defaultValue: "" },
  batch_id: { type: DataTypes.STRING(64), allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  indexes: [
    { fields: ["entry_date"] },
    { fields: ["destination"] },
    { fields: ["vehicle_no"] },
    { fields: ["batch_id"] },
  ],
});

module.exports = DispatchLog;
