const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// Mirrors lib/db/src/schema/equipment-log.ts — daily HMR + KM readings.
const EquipmentLog = sequelize.define("equipment_log", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  entry_date: { type: DataTypes.DATEONLY, allowNull: false },
  date_display: { type: DataTypes.STRING(32), allowNull: false },
  month: { type: DataTypes.STRING(32), allowNull: false, defaultValue: "" },
  shift: { type: DataTypes.STRING(64), allowNull: false, defaultValue: "" },
  department: { type: DataTypes.STRING(64), allowNull: false, defaultValue: "" },
  filled_by: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
  equipment: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
  operator: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
  opening_hmr: { type: DataTypes.DOUBLE, allowNull: true },
  closing_hmr: { type: DataTypes.DOUBLE, allowNull: true },
  running_hours: { type: DataTypes.DOUBLE, allowNull: true },
  opening_km: { type: DataTypes.DOUBLE, allowNull: true },
  closing_km: { type: DataTypes.DOUBLE, allowNull: true },
  running_km: { type: DataTypes.DOUBLE, allowNull: true },
  description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
  no_of_trips: { type: DataTypes.INTEGER, allowNull: true },
  remarks: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
  batch_id: { type: DataTypes.STRING(64), allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  indexes: [
    { fields: ["entry_date"] },
    { fields: ["equipment"] },
    { fields: ["department"] },
    { fields: ["batch_id"] },
  ],
});

module.exports = EquipmentLog;
