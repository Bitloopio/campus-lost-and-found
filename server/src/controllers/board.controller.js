// What students see. Every response goes through toPublicItem(), so the
// staff-only fields never leave the server, whatever the query.
const Item = require('../models/Item');
const AppError = require('../utils/AppError');
const { toPublicItem } = require('../services/rules');

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const ON_BOARD = ['available', 'claim_pending'];

// GET /api/board?q=&category=&area=
async function listBoard(req, res) {
  const { q, category, area } = req.query;
  const filter = { status: { $in: ON_BOARD } };
  if (category) filter.category = category;
  if (area) filter.area = area;
  if (q && q.trim()) {
    const pattern = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ title: pattern }, { description: pattern }];
  }

  const items = await Item.find(filter).sort({ foundAt: -1 }).limit(100);
  res.json({ success: true, data: items.map(toPublicItem) });
}

// GET /api/board/:id
async function getBoardItem(req, res) {
  const item = await Item.findById(req.params.id);
  if (!item || !ON_BOARD.includes(item.status)) throw new AppError('Item not found', 404);
  res.json({ success: true, data: toPublicItem(item) });
}

module.exports = { listBoard, getBoardItem };
