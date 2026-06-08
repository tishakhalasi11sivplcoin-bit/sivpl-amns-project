const sequelize = require("../config/database");
const TripLog = require("./TripLog");
const EquipmentLog = require("./EquipmentLog");
const DieselIssueLog = require("./DieselIssueLog");
const EquipmentCapacity = require("./EquipmentCapacity");

module.exports = { sequelize, TripLog, EquipmentLog, DieselIssueLog, EquipmentCapacity };
