const Item = require('../models/Item');
const Claim = require('../models/Claim');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { photoPathOf } = require('../middleware/upload');
const { DISPOSE_AFTER_DAYS } = require('../config/constants');
const {
  defaultPhotoPublic,
  disposeBlockReason,
  rollMatches,
  normaliseRoll,
  csvCell,
} = require('../services/rules');

const PUBLIC_FIELDS = ['category', 'title', 'area', 'colour', 'description'];
const HIDDEN_FIELDS = ['exactSpot', 'brand', 'marks'];

const toBool = (v) => v === true || v === 'true';

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Load an item with its staff-only details, or fail with 404.
async function findItemOr404(id) {
  const item = await Item.findById(id).select('+hidden');
  if (!item) throw new AppError('Item not found', 404);
  return item;
}

// POST /api/items  (collector, desk) - multipart with optional "photo"
async function createItem(req, res) {
  const { body, user } = req;

  const item = new Item({
    category: body.category,
    area: body.area,
    colour: body.colour || 'other',
    title: body.title || '',
    description: body.description || '',
    photoPath: photoPathOf(req.file),
    photoPublic: body.photoPublic === undefined ? defaultPhotoPublic(body.category) : toBool(body.photoPublic),
    // Collectors don't type the time: it is the moment they save.
    // Desk staff may enter an earlier time for an item handed in late.
    foundAt: user.role === 'desk' && body.foundAt ? new Date(body.foundAt) : new Date(),
    hidden: {
      exactSpot: body.exactSpot || '',
      brand: body.brand || '',
      marks: body.marks || '',
    },
    collectedBy: user._id,
  });
  item.addHistory('logged', user._id);
  await item.save();

  res.status(201).json({ success: true, data: item });
}

// GET /api/items/mine  (collector, desk) - the items I logged, newest first
async function myItems(req, res) {
  const items = await Item.find({ collectedBy: req.user._id })
    .select('+hidden')
    .sort({ foundAt: -1 })
    .limit(50);
  res.json({ success: true, data: items });
}

// GET /api/items  (desk) - the register, with filters and pagination
async function listRegister(req, res) {
  const { status, area, category, collector, q, from, to } = req.query;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 25;

  const filter = {};
  if (status) filter.status = status;
  if (area) filter.area = area;
  if (category) filter.category = category;
  if (collector) filter.collectedBy = collector;
  if (from || to) {
    filter.foundAt = {};
    if (from) filter.foundAt.$gte = new Date(from);
    if (to) filter.foundAt.$lte = new Date(to);
  }
  if (q && q.trim()) {
    const pattern = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [
      { title: pattern },
      { description: pattern },
      { 'hidden.brand': pattern },
      { 'hidden.exactSpot': pattern },
      { 'returnedTo.rollNumber': pattern },
    ];
  }

  const [items, total] = await Promise.all([
    Item.find(filter)
      .select('+hidden')
      .sort({ foundAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('collectedBy', 'name')
      .populate('returnedTo.student', 'name rollNumber')
      .populate('returnedTo.by', 'name')
      .populate('disposal.by', 'name')
      .populate({ path: 'approvedClaim', select: 'student', populate: { path: 'student', select: 'name rollNumber' } }),
    Item.countDocuments(filter),
  ]);

  // How many claims are waiting on each item (to flag "2 claims").
  const pending = await Claim.aggregate([
    { $match: { item: { $in: items.map((i) => i._id) }, status: 'pending' } },
    { $group: { _id: '$item', count: { $sum: 1 } } },
  ]);
  const pendingByItem = Object.fromEntries(pending.map((p) => [String(p._id), p.count]));

  res.json({
    success: true,
    data: {
      items: items.map((i) => ({ ...i.toJSON(), pendingClaims: pendingByItem[String(i._id)] || 0 })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    },
  });
}

// GET /api/items/:id  (desk) - full record: details, claims, history
async function getItem(req, res) {
  const item = await Item.findById(req.params.id)
    .select('+hidden')
    .populate('collectedBy', 'name')
    .populate('history.by', 'name role')
    .populate('returnedTo.student', 'name rollNumber')
    .populate('returnedTo.by', 'name');
  if (!item) throw new AppError('Item not found', 404);

  const claims = await Claim.find({ item: item._id })
    .sort({ createdAt: 1 })
    .populate('student', 'name rollNumber');

  res.json({ success: true, data: { item, claims } });
}

// PATCH /api/items/:id  (desk) - correct details, add hidden details, change photo
async function updateItem(req, res) {
  const item = await findItemOr404(req.params.id);
  const { body } = req;

  for (const field of PUBLIC_FIELDS) {
    if (body[field] !== undefined) item[field] = body[field];
  }
  for (const field of HIDDEN_FIELDS) {
    if (body[field] !== undefined) item.hidden[field] = body[field];
  }
  if (body.photoPublic !== undefined) item.photoPublic = toBool(body.photoPublic);
  if (body.foundAt) item.foundAt = new Date(body.foundAt);
  if (req.file) item.photoPath = photoPathOf(req.file);

  item.addHistory('edited', req.user._id);
  await item.save();
  res.json({ success: true, data: item });
}

// POST /api/items/:id/dispose  (desk)
async function disposeItem(req, res) {
  const item = await findItemOr404(req.params.id);
  const reason = disposeBlockReason(item);
  if (reason) throw new AppError(reason, 400);

  item.status = 'disposed';
  item.disposal = { at: new Date(), by: req.user._id, note: req.body.note || '' };
  item.addHistory('disposed', req.user._id, req.body.note);
  await item.save();
  res.json({ success: true, data: item });
}

// GET /api/items/handover?roll=23CSE1042  (desk)
// Items that are approved for this student and waiting at the desk.
async function handoverLookup(req, res) {
  const roll = normaliseRoll(req.query.roll);
  const student = await User.findOne({ rollNumber: roll, role: 'student' });
  if (!student) {
    return res.json({ success: true, data: { student: null, items: [] } });
  }

  const claims = await Claim.find({ student: student._id, status: 'approved' }).select('_id');
  const items = await Item.find({ status: 'ready_to_collect', approvedClaim: { $in: claims.map((c) => c._id) } })
    .sort({ updatedAt: 1 });

  res.json({
    success: true,
    data: { student: { _id: student._id, name: student.name, rollNumber: student.rollNumber }, items },
  });
}

// POST /api/items/:id/handover  (desk) - the student is at the desk with their ID
async function handover(req, res) {
  const item = await findItemOr404(req.params.id);
  if (item.status !== 'ready_to_collect') {
    throw new AppError('This item is not waiting to be collected', 400);
  }

  const claim = await Claim.findById(item.approvedClaim).populate('student', 'name rollNumber');
  if (!claim || claim.status !== 'approved') {
    throw new AppError('No approved claim found for this item', 409);
  }
  if (!rollMatches(req.body.rollNumber, claim.student.rollNumber)) {
    throw new AppError('The roll number on the ID card does not match the approved student', 400);
  }

  const now = new Date();
  claim.status = 'collected';
  await claim.save();

  item.status = 'returned';
  item.returnedTo = { 
    student: claim.student._id,
    name: claim.student.name, 
    rollNumber: claim.student.rollNumber, 
    idChecked: true,
    at: now, 
    by: req.user._id 
  };
  item.addHistory('returned', req.user._id, `Collected by ${claim.student.rollNumber}, ID checked`);
  await item.save();

  res.json({ success: true, data: item });
}

// GET /api/items/stats  (desk) - numbers for the dashboard
async function stats(_req, res) {
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);
  const oldDate = new Date(Date.now() - DISPOSE_AFTER_DAYS * 24 * 60 * 60 * 1000);

  const [byStatus, pendingClaims, returnedThisMonth, unclaimedOld] = await Promise.all([
    Item.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Claim.countDocuments({ status: 'pending' }),
    Item.countDocuments({ status: 'returned', 'returnedTo.at': { $gte: startOfMonth } }),
    Item.countDocuments({ status: 'available', foundAt: { $lte: oldDate } }),
  ]);

  const counts = Object.fromEntries(byStatus.map((s) => [s._id, s.count]));
  res.json({
    success: true,
    data: {
      atOffice: (counts.available || 0) + (counts.claim_pending || 0) + (counts.ready_to_collect || 0),
      readyToCollect: counts.ready_to_collect || 0,
      pendingClaims,
      returnedThisMonth,
      unclaimedOld,
    },
  });
}

// GET /api/items/export.csv  (desk) - the whole register as a spreadsheet file
async function exportCsv(_req, res) {
  const items = await Item.find()
    .select('+hidden')
    .sort({ foundAt: -1 })
    .populate('collectedBy', 'name')
    .populate('returnedTo.by', 'name');

  const header = ['Item', 'Category', 'Colour', 'Area', 'Exact spot', 'Found at', 'Collected by', 'Status',
    'Returned to (name)', 'Returned to (roll)', 'ID checked', 'Returned at', 'Handed over by'];
  const rows = items.map((i) => [
    i.title, i.category, i.colour, i.area, i.hidden?.exactSpot, i.foundAt?.toISOString(),
    i.collectedBy?.name, i.status, i.returnedTo?.name, i.returnedTo?.rollNumber,
    i.returnedTo?.idChecked ? 'yes' : '', i.returnedTo?.at?.toISOString(), i.returnedTo?.by?.name,
  ]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');

  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="lost-and-found-register.csv"');
  res.send(`﻿${csv}`); // the BOM makes Excel read Hindi/UTF-8 text correctly
}

module.exports = {
  createItem,
  myItems,
  listRegister,
  getItem,
  updateItem,
  disposeItem,
  handoverLookup,
  handover,
  stats,
  exportCsv,
};
