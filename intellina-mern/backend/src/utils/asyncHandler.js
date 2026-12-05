// Forwards rejected promises to Express' error middleware (no unhandled rejections).
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
