const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// Read-only model — same table as diesel backend owns. Used here for the
// OperatorDieselReport + driver-breakdown report which need diesel data.
const DieselIssueLog = sequelize.define("diesel_issue_log", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  entry_date: { type: DataTypes.DATEONLY, allowNull: false },
  date_display: { type: DataTypes.STRING(32), allowNull: false },
  shift: { type: DataTypes.STRING(64), allowNull: false, defaultValue: "" },
  filled_by: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
  equipment: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
  operator: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
  qty_litres: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 0 },
  km_reading: { type: DataTypes.DOUBLE, allowNull: true },
  hmr_reading: { type: DataTypes.DOUBLE, allowNull: true },
  slip_sr_no: { type: DataTypes.STRING(64), allowNull: false, defaultValue: "" },
  issued_by: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
  remarks: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
  km_photo_url: { type: DataTypes.TEXT, allowNull: true },
  hmr_photo_url: { type: DataTypes.TEXT, allowNull: true },
  slip_photo_url: { type: DataTypes.TEXT, allowNull: true },
  batch_id: { type: DataTypes.STRING(64), allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
});

module.exports = DieselIssueLog;
