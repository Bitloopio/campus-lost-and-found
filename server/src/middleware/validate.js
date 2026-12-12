const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

// Runs after a list of express-validator rules.
// If any rule failed, stop here and return 400 with a per-field list of problems.
function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));
  throw new AppError('Validation failed', 400, details);
}

module.exports = validate;
