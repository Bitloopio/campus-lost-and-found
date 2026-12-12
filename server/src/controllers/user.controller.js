const User = require('../models/User');
const AppError = require('../utils/AppError');

// GET /api/users/staff  (desk) - collector and desk accounts
async function listStaff(_req, res) {
  const staff = await User.find({ role: { $in: ['collector', 'desk'] } }).sort({ role: 1, name: 1 });
  res.json({ success: true, data: staff });
}

// POST /api/users/staff  (desk) - create a collector or desk account
async function createStaff(req, res) {
  const { name, email, password, role } = req.body;
  if (await User.exists({ email })) throw new AppError('An account with this email already exists', 409);

  const user = await User.create({ name, email, password, role });
  res.status(201).json({ success: true, data: user });
}

module.exports = { listStaff, createStaff };
