const { Router } = require('express');
const c = require('../controllers/user.controller');
const { staffRules } = require('../validators/auth.validators');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = Router();

router.use(requireAuth, requireRole('desk'));
router.get('/staff', c.listStaff);
router.post('/staff', staffRules, validate, c.createStaff);

module.exports = router;
