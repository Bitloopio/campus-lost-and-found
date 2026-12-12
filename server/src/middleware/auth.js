const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');

// Protects a route: expects "Authorization: Bearer <token>".
// On success the logged-in user is available as req.user.
async function requireAuth(req, _res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError('Please log in', 401);

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError('Your session has expired. Please log in again', 401);
  }

  // The account may have been deleted since the token was issued.
  const user = await User.findById(payload.sub);
  if (!user) throw new AppError('Your session has expired. Please log in again', 401);

  req.user = user;
  next();
}

// Allows only the given roles, e.g. requireRole('desk') or requireRole('collector', 'desk').
// Always used after requireAuth.
function requireRole(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError('You do not have permission to do this', 403);
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
