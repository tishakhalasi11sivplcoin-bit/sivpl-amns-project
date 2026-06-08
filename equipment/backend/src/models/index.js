const sequelize = require("../config/database");
const EquipmentLog = require("./EquipmentLog");
const DieselIssueLog = require("./DieselIssueLog");
const TripLog = require("./TripLog");

module.exports = { sequelize, EquipmentLog, DieselIssueLog, TripLog };
