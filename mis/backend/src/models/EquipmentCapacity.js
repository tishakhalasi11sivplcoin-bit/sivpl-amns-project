const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// OWNED by MIS backend — equipment name is the primary key. Stores
// "Avg Qty per trip" (MT moved per trip) used by HEMM D-P dashboard to
// convert trip counts → tonnage. User edits inline from the report page.
const EquipmentCapacity = sequelize.define("equipment_capacity", {
  equipment: { type: DataTypes.STRING(255), primaryKey: true },
  avg_qty_per_trip: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 0 },
  updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
});

module.exports = EquipmentCapacity;
