// One-line request log: METHOD URL → STATUS in Nms.
module.exports = function requestLogger(req, res, next) {
  const t0 = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - t0;
    console.log(`[req] ${req.method} ${req.originalUrl} → ${res.statusCode} in ${ms}ms`);
  });
  next();
};
