const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const { removeUploaded } = require('./upload');

// 404 for any /api route that did not match.
function notFound(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

// Central error handler. Every thrown/rejected error ends up here,
// and every error response has the same shape:
//   { success: false, message: string, details?: [{ field, message }] }
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  // A request that failed should not leave its uploaded photo behind.
  removeUploaded(req.file);

  let status = 500;
  let message = 'Something went wrong on our side';
  let details;

  if (err instanceof AppError) {
    status = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (err instanceof mongoose.Error.ValidationError) {
    // Schema-level validation (backup to the request validators).
    status = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    // e.g. an id that is not a valid MongoDB ObjectId
    status = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    // Unique index violation (duplicate email, roll number or claim).
    status = 409;
    const keys = Object.keys(err.keyValue || {});
    if (keys.includes('item') && keys.includes('student')) message = 'You have already claimed this item';
    else if (keys.includes('rollNumber')) message = 'An account with this roll number already exists';
    else message = 'An account with this email already exists';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request is too large';
  } else if (err.type === 'entity.parse.failed') {
    // Body was not valid JSON.
    status = 400;
    message = 'Malformed JSON in request body';
  }

  // Other libraries' client errors (e.g. a missing photo file -> 404).
  if (status === 500 && err.status >= 400 && err.status < 500) {
    status = err.status;
    message = status === 404 ? 'Not found' : 'Bad request';
  }

  if (status === 500 && process.env.NODE_ENV !== 'test') {
    console.error(err);
  }

  const body = { success: false, message };
  if (details) body.details = details;
  res.status(status).json(body);
}

module.exports = { notFound, errorHandler };
