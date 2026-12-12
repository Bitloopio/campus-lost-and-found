// A known, expected error (bad input, not found, unauthorized...).
// The error handler sends its message to the client as-is.
// Anything that is NOT an AppError is treated as an unexpected 500.
class AppError extends Error {
  constructor(message, statusCode = 400, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

module.exports = AppError;
