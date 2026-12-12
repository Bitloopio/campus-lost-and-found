const Item = require('../models/Item');
const Claim = require('../models/Claim');
const AppError = require('../utils/AppError');
const { photoPathOf } = require('../middleware/upload');
const { checkFields } = require('../validators/claim.validators');
const {
  claimBlockReason,
  lostBeforeFound,
  statusAfterClaimsChange,
  toPublicItem,
} = require('../services/rules');

async function findClaimOr404(id) {
  const claim = await Claim.findById(id);
  if (!claim) throw new AppError('Claim not found', 404);
  return claim;
}

// After claims change, move the item between "available" and "claim_pending".
async function refreshItemStatus(item) {
  const pendingCount = await Claim.countDocuments({ item: item._id, status: 'pending' });
  item.status = statusAfterClaimsChange(item.status, pendingCount);
}

// POST /api/claims  (student) - multipart with optional "photo"
async function createClaim(req, res) {
  const { body, user } = req;
  const item = await Item.findById(body.itemId);
  if (!item) throw new AppError('Item not found', 404);

  const [alreadyClaimed, openClaimCount] = await Promise.all([
    Claim.exists({ item: item._id, student: user._id }),
    Claim.countDocuments({ student: user._id, status: 'pending' }),
  ]);
  const blocked = claimBlockReason({ itemStatus: item.status, alreadyClaimed: Boolean(alreadyClaimed), openClaimCount });
  if (blocked) throw new AppError(blocked, 409);

  const claim = await Claim.create({
    item: item._id,
    student: user._id,
    lostPlace: body.lostPlace,
    lostAt: new Date(body.lostAt),
    brandColour: body.brandColour,
    marks: body.marks,
    photoPath: photoPathOf(req.file),
  });

  item.status = 'claim_pending';
  item.addHistory('claim_received', user._id);
  await item.save();

  res.status(201).json({ success: true, data: claim });
}

// GET /api/claims/mine  (student)
async function myClaims(req, res) {
  const claims = await Claim.find({ student: req.user._id }).sort({ createdAt: -1 }).populate('item');
  // The item goes through toPublicItem: students never get staff-only fields.
  const data = claims.map((c) => ({
    _id: c._id,
    status: c.status,
    rejectReason: c.status === 'rejected' ? c.rejectReason : undefined,
    createdAt: c.createdAt,
    reviewedAt: c.reviewedAt,
    collectedAt: c.status === 'collected' ? c.updatedAt : undefined,
    item: c.item ? toPublicItem(c.item) : null,
  }));
  res.json({ success: true, data });
}

// DELETE /api/claims/:id  (student) - withdraw my own pending claim
async function cancelClaim(req, res) {
  const claim = await findClaimOr404(req.params.id);
  if (!claim.student.equals(req.user._id)) throw new AppError('Claim not found', 404);
  if (claim.status !== 'pending') throw new AppError('Only a pending claim can be withdrawn', 400);

  claim.status = 'cancelled';
  await claim.save();

  const item = await Item.findById(claim.item);
  if (item) {
    await refreshItemStatus(item);
    item.addHistory('claim_cancelled', req.user._id);
    await item.save();
  }
  res.json({ success: true, data: claim });
}

// GET /api/claims?status=pending  (desk) - the review queue, oldest first
async function listClaims(req, res) {
  const status = req.query.status || 'pending';
  const claims = await Claim.find({ status })
    .sort({ createdAt: 1 })
    .limit(200)
    .populate('student', 'name rollNumber')
    .populate('item', 'category title area colour photoPath status foundAt');

  const pending = await Claim.aggregate([
    { $match: { status: 'pending' } },
    { $group: { _id: '$item', count: { $sum: 1 } } },
  ]);
  const pendingByItem = Object.fromEntries(pending.map((p) => [String(p._id), p.count]));

  res.json({
    success: true,
    data: claims.map((c) => ({ ...c.toJSON(), claimsOnItem: pendingByItem[String(c.item?._id)] || 0 })),
  });
}

// GET /api/claims/:id  (desk) - one claim next to the item's hidden details
async function getClaim(req, res) {
  const claim = await Claim.findById(req.params.id).populate('student', 'name rollNumber email');
  if (!claim) throw new AppError('Claim not found', 404);

  const item = await Item.findById(claim.item).select('+hidden').populate('collectedBy', 'name');
  const otherPending = await Claim.countDocuments({ item: claim.item, status: 'pending', _id: { $ne: claim._id } });

  res.json({
    success: true,
    data: {
      claim,
      item,
      otherPendingClaims: otherPending,
      lostBeforeFound: item ? lostBeforeFound(claim.lostAt, item.foundAt) : null,
    },
  });
}

// POST /api/claims/:id/approve  (desk)
async function approveClaim(req, res) {
  const claim = await findClaimOr404(req.params.id);
  if (claim.status !== 'pending') throw new AppError('Only a pending claim can be approved', 400);

  const item = await Item.findById(claim.item);
  if (!item || item.status !== 'claim_pending') {
    throw new AppError('This item is not waiting for a decision', 409);
  }

  const now = new Date();
  const checks = {};
  for (const f of checkFields) checks[f] = Boolean(req.body.checks?.[f]);

  claim.set({ status: 'approved', reviewedBy: req.user._id, reviewedAt: now, checks });
  await claim.save();

  // Only one person can own the item: any other waiting claims are closed.
  await Claim.updateMany(
    { item: item._id, status: 'pending', _id: { $ne: claim._id } },
    { status: 'rejected', rejectReason: 'Another claim for this item was approved', reviewedBy: req.user._id, reviewedAt: now }
  );

  item.status = 'ready_to_collect';
  item.approvedClaim = claim._id;
  item.addHistory('claim_approved', req.user._id);
  await item.save();

  res.json({ success: true, data: claim });
}

// POST /api/claims/:id/reject  (desk) - a reason is required; the student sees it
async function rejectClaim(req, res) {
  const claim = await findClaimOr404(req.params.id);
  if (claim.status !== 'pending') throw new AppError('Only a pending claim can be rejected', 400);

  claim.set({ status: 'rejected', rejectReason: req.body.reason, reviewedBy: req.user._id, reviewedAt: new Date() });
  await claim.save();

  const item = await Item.findById(claim.item);
  if (item) {
    await refreshItemStatus(item);
    item.addHistory('claim_rejected', req.user._id, req.body.reason);
    await item.save();
  }
  res.json({ success: true, data: claim });
}

module.exports = { createClaim, myClaims, cancelClaim, listClaims, getClaim, approveClaim, rejectClaim };
