const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');

function signToken(userId) {
  // `sub` (subject) is the standard JWT claim for "who this token is about".
  return jwt.sign({ sub: userId.toString() }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

// POST /api/auth/register  (students only; staff accounts are made by desk staff)
async function register(req, res) {
  const { name, email, password, rollNumber } = req.body;

  if (await User.exists({ email })) {
    throw new AppError('An account with this email already exists', 409);
  }
  if (await User.exists({ rollNumber: rollNumber.toUpperCase() })) {
    throw new AppError('An account with this roll number already exists', 409);
  }

  const user = await User.create({ name, email, password, rollNumber, role: 'student' });
  res.status(201).json({ success: true, data: { user, token: signToken(user._id) } });
}

// POST /api/auth/login  (all roles)
async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  // Same message for "no such user" and "wrong password", so the API
  // doesn't reveal which emails are registered.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }
  res.json({ success: true, data: { user, token: signToken(user._id) } });
}

// GET /api/auth/me
function me(req, res) {
  res.json({ success: true, data: { user: req.user } });
}

module.exports = { register, login, me };
