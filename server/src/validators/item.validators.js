const { body, param, query } = require('express-validator');
const { CATEGORIES, AREAS, COLOURS, ITEM_STATUSES } = require('../config/constants');

const idRule = [param('id').isMongoId().withMessage('Invalid id')];

// Form fields arrive as text (multipart/form-data), so booleans are "true"/"false".
const booleanText = (field) =>
  body(field).optional().isIn(['true', 'false', true, false]).withMessage(`${field} must be true or false`);

const textMax = (field, max) =>
  body(field).optional().isString().trim().isLength({ max }).withMessage(`${field} must be at most ${max} characters`);

// Used for both creating and editing. On create, category and area are required.
function itemBodyRules(isCreate) {
  const req = (chain) => (isCreate ? chain : chain.optional());
  return [
    req(body('category')).isIn(CATEGORIES).withMessage('Choose what the item is'),
    req(body('area')).isIn(AREAS).withMessage('Choose where it was found'),
    body('colour').optional().isIn(COLOURS).withMessage('Choose a colour'),
    textMax('title', 60),
    textMax('description', 300),
    booleanText('photoPublic'),
    body('foundAt').optional({ values: 'falsy' }).isISO8601().withMessage('Found date is not a valid date')
      .custom((value) => new Date(value) <= new Date(Date.now() + 5 * 60 * 1000))
      .withMessage('Found date cannot be in the future'),
    textMax('exactSpot', 120),
    textMax('brand', 60),
    textMax('marks', 300),
  ];
}

const createItemRules = itemBodyRules(true);
const updateItemRules = [...idRule, ...itemBodyRules(false)];

const registerQueryRules = [
  query('status').optional().isIn(ITEM_STATUSES).withMessage('Unknown status'),
  query('area').optional().isIn(AREAS).withMessage('Unknown area'),
  query('category').optional().isIn(CATEGORIES).withMessage('Unknown category'),
  query('collector').optional().isMongoId().withMessage('Invalid collector'),
  query('q').optional().isLength({ max: 60 }).withMessage('Search text is too long'),
  query('from').optional().isISO8601().withMessage('From date is invalid'),
  query('to').optional().isISO8601().withMessage('To date is invalid'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive number'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be 1-100'),
];

const boardQueryRules = [
  query('category').optional().isIn(CATEGORIES).withMessage('Unknown category'),
  query('area').optional().isIn(AREAS).withMessage('Unknown area'),
  query('q').optional().isLength({ max: 60 }).withMessage('Search text is too long'),
];

const handoverRules = [
  ...idRule,
  body('idChecked').custom((v) => v === true || v === 'true').withMessage('Check the college ID first'),
  body('rollNumber').trim().notEmpty().withMessage('Type the roll number from the ID card'),
];

const handoverLookupRules = [
  query('roll').notEmpty().withMessage('Type the student\'s roll number'),
];

const disposeRules = [...idRule, textMax('note', 200)];

module.exports = {
  idRule,
  createItemRules,
  updateItemRules,
  registerQueryRules,
  boardQueryRules,
  handoverRules,
  handoverLookupRules,
  disposeRules,
};
