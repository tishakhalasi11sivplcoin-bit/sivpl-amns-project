const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// Read-only mirror — owned by trip backend. We declare it here so
// Sequelize knows the column types; AUTO_SYNC won't drop or alter the
// real table because we use alter:false.
const TripLog = sequelize.define("trip_log", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  entry_date: { type: DataTypes.DATEONLY, allowNull: false },
  date_display: { type: DataTypes.STRING(32), allowNull: false },
  start_time: { type: DataTypes.STRING(16), allowNull: false },
  stop_time: { type: DataTypes.STRING(16), allowNull: false },
  activity: { type: DataTypes.STRING(255), allowNull: false },
  sub_area: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
  remarks: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
  duration_minutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  shift: { type: DataTypes.STRING(64), allowNull: false },
  report_type: { type: DataTypes.STRING(64), allowNull: false },
  batch_id: { type: DataTypes.STRING(64), allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
});

module.exports = TripLog;
