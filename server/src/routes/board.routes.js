const { Router } = require('express');
const c = require('../controllers/board.controller');
const rules = require('../validators/item.validators');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');

const router = Router();

// Any logged-in user can browse the public board.
router.use(requireAuth);
router.get('/', rules.boardQueryRules, validate, c.listBoard);
router.get('/:id', rules.idRule, validate, c.getBoardItem);

module.exports = router;
