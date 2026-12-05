const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

/** validate(zodSchema, 'body' | 'query') – replaces the source with the parsed (sanitised) value. */
const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(new AppError(400, `Validation failed: ${details.map((d) => `${d.field || 'input'} ${d.message}`).join('; ')}`, details));
  }
  req[source] = result.data;
  next();
};

const validateObjectId = (...params) => (req, _res, next) => {
  for (const p of params) {
    if (!mongoose.isValidObjectId(req.params[p])) return next(new AppError(400, `Invalid ${p}`));
  }
  next();
};

module.exports = { validate, validateObjectId };
