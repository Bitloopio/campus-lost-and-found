const { body } = require('express-validator');

const email = () =>
  body('email').trim().notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Email is invalid').normalizeEmail();

const name = () =>
  body('name').trim().notEmpty().withMessage('Name is required')
    .isLength({ max: 60 }).withMessage('Name must be at most 60 characters');

const password = () =>
  body('password').isString().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters');

// Students sign up themselves, with their college roll number.
const registerRules = [
  name(),
  email(),
  password(),
  body('rollNumber').trim().notEmpty().withMessage('Roll number is required')
    .matches(/^[A-Za-z0-9]{4,20}$/).withMessage('Roll number should be 4-20 letters or digits'),
];

const loginRules = [email(), body('password').notEmpty().withMessage('Password is required')];

// Desk staff create collector and desk accounts.
const staffRules = [
  name(),
  email(),
  password(),
  body('role').isIn(['collector', 'desk']).withMessage('Role must be collector or desk'),
];

module.exports = { registerRules, loginRules, staffRules };
