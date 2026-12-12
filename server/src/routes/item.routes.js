const { Router } = require('express');
const c = require('../controllers/item.controller');
const rules = require('../validators/item.validators');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { optionalPhoto } = require('../middleware/upload');

const router = Router();
const staff = requireRole('collector', 'desk');
const desk = requireRole('desk');

router.use(requireAuth);

// Fixed paths first, so Express doesn't read "mine" or "stats" as an :id.
router.get('/mine', staff, c.myItems);
router.get('/stats', desk, c.stats);
router.get('/export.csv', desk, c.exportCsv);
router.get('/handover', desk, rules.handoverLookupRules, validate, c.handoverLookup);

// optionalPhoto runs before validation because it is what reads the
// multipart form into req.body.
router.post('/', staff, optionalPhoto, rules.createItemRules, validate, c.createItem);
router.get('/', desk, rules.registerQueryRules, validate, c.listRegister);

router.get('/:id', desk, rules.idRule, validate, c.getItem);
router.patch('/:id', desk, optionalPhoto, rules.updateItemRules, validate, c.updateItem);
router.post('/:id/dispose', desk, rules.disposeRules, validate, c.disposeItem);
router.post('/:id/handover', desk, rules.handoverRules, validate, c.handover);

module.exports = router;
