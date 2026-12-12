const { Router } = require('express');
const c = require('../controllers/claim.controller');
const rules = require('../validators/claim.validators');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { optionalPhoto } = require('../middleware/upload');

const router = Router();
const student = requireRole('student');
const desk = requireRole('desk');

router.use(requireAuth);

router.get('/mine', student, c.myClaims);
router.post('/', student, optionalPhoto, rules.createClaimRules, validate, c.createClaim);
router.delete('/:id', student, rules.idRule, validate, c.cancelClaim);

router.get('/', desk, rules.listClaimsRules, validate, c.listClaims);
router.get('/:id', desk, rules.idRule, validate, c.getClaim);
router.post('/:id/approve', desk, rules.approveRules, validate, c.approveClaim);
router.post('/:id/reject', desk, rules.rejectRules, validate, c.rejectClaim);

module.exports = router;
