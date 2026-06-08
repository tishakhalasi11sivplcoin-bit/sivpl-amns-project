// Common helper: parse ?from=YYYY-MM-DD&to=YYYY-MM-DD into a Sequelize
// WHERE clause on entry_date. Both bounds inclusive.
const { Op } = require("sequelize");

function dateRangeWhere(query) {
  const where = {};
  if (query.from || query.to) {
    where.entry_date = {};
    if (query.from) where.entry_date[Op.gte] = query.from;
    if (query.to) where.entry_date[Op.lte] = query.to;
  }
  return where;
}

module.exports = { dateRangeWhere };
