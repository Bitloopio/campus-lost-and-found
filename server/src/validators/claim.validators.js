const { body, param, query } = require('express-validator');
const { CLAIM_STATUSES } = require('../config/constants');

const idRule = [param('id').isMongoId().withMessage('Invalid id')];

const createClaimRules = [
  body('itemId').isMongoId().withMessage('Invalid item'),
  body('lostPlace').trim().notEmpty().withMessage('Say exactly where you lost it')
    .isLength({ max: 150 }).withMessage('Place must be at most 150 characters'),
  body('lostAt').isISO8601().withMessage('Say when you lost it')
    .custom((v) => new Date(v) <= new Date(Date.now() + 5 * 60 * 1000))
    .withMessage('That date is in the future'),
  body('brandColour').trim().notEmpty().withMessage('Say the brand and colour')
    .isLength({ max: 100 }).withMessage('Brand and colour must be at most 100 characters'),
  body('marks').trim().isLength({ min: 3 }).withMessage('Describe a mark, or what is inside')
    .isLength({ max: 400 }).withMessage('At most 400 characters'),
];

const listClaimsRules = [
  query('status').optional().isIn(CLAIM_STATUSES).withMessage('Unknown status'),
];

const checkFields = ['photo', 'place', 'time', 'brandColour', 'marks'];

const approveRules = [
  ...idRule,
  ...checkFields.map((f) => body(`checks.${f}`).optional().isBoolean().withMessage('Checks must be true or false')),
];

const rejectRules = [
  ...idRule,
  body('reason').trim().isLength({ min: 5 }).withMessage('Give a reason the student can understand (5+ characters)')
    .isLength({ max: 300 }).withMessage('Reason must be at most 300 characters'),
];

module.exports = { idRule, createClaimRules, listClaimsRules, approveRules, rejectRules, checkFields };
