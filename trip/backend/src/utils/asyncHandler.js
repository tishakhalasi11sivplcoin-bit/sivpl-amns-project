// Tiny helper so controllers can `throw` / `await` without try/catch.
// Usage:  router.get("/x", asyncHandler(async (req, res) => { ... }))
module.exports = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
