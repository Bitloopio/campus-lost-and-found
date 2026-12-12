// Business rules as plain functions: no database, no Express.
// Controllers load the data, call these, and act on the answer.
// Because they are pure, tests/unit/rules.test.js can check every rule
// without starting MongoDB.

const { MAX_OPEN_CLAIMS, DISPOSE_AFTER_DAYS, VALUABLE_CATEGORIES } = require('../config/constants');

const DAY_MS = 24 * 60 * 60 * 1000;

// Monday 00:00 (UTC) of the week that `date` falls in.
// Students are shown this instead of the exact date the item was found.
function weekStart(date) {
  const d = new Date(date);
  const day = d.getUTCDay(); // 0 = Sunday
  const diff = (day + 6) % 7; // days since Monday
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diff));
  return monday.toISOString().slice(0, 10);
}

// What a student may see of an item. Anything not listed here
// (exact time, hidden details, who collected it, private photo) never
// leaves the server for a student.
function toPublicItem(item) {
  return {
    _id: item._id,
    category: item.category,
    title: item.title || '',
    area: item.area,
    colour: item.colour,
    description: item.description || '',
    photoPath: item.photoPublic ? item.photoPath : null,
    photoHidden: !item.photoPublic, // so the card can say "hidden" instead of "no photo"
    foundWeek: weekStart(item.foundAt),
    // Students only need to know it is still at the office.
    status: item.status === 'available' || item.status === 'claim_pending' ? 'at_office' : 'closed',
  };
}

// Default for the "show photo to students" switch.
function defaultPhotoPublic(category) {
  return !VALUABLE_CATEGORIES.includes(category);
}

/**
 * Can this student claim this item? Returns null if yes, or a reason if not.
 * @param {object} p
 * @param {string} p.itemStatus
 * @param {boolean} p.alreadyClaimed   the student has any claim on this item already
 * @param {number}  p.openClaimCount   the student's pending claims across all items
 */
function claimBlockReason({ itemStatus, alreadyClaimed, openClaimCount }) {
  if (itemStatus !== 'available' && itemStatus !== 'claim_pending') {
    return 'This item can no longer be claimed';
  }
  if (alreadyClaimed) return 'You have already claimed this item';
  if (openClaimCount >= MAX_OPEN_CLAIMS) {
    return `You can have at most ${MAX_OPEN_CLAIMS} open claims at a time`;
  }
  return null;
}

// A claim only makes sense if the student lost it before it was found.
// One hour of slack covers people guessing the time roughly.
function lostBeforeFound(lostAt, foundAt) {
  return new Date(lostAt).getTime() <= new Date(foundAt).getTime() + 60 * 60 * 1000;
}

// Roll numbers are compared ignoring case and spaces.
function normaliseRoll(roll) {
  return String(roll || '').replace(/\s+/g, '').toUpperCase();
}

function rollMatches(a, b) {
  return normaliseRoll(a) !== '' && normaliseRoll(a) === normaliseRoll(b);
}

// Only items nobody is claiming, older than DISPOSE_AFTER_DAYS, can be disposed.
function disposeBlockReason(item, now = new Date()) {
  if (item.status !== 'available') return 'Only unclaimed items can be disposed';
  const ageDays = (now.getTime() - new Date(item.foundAt).getTime()) / DAY_MS;
  if (ageDays < DISPOSE_AFTER_DAYS) {
    return `Items can be disposed only after ${DISPOSE_AFTER_DAYS} days`;
  }
  return null;
}

// Which item status follows once claims change. Used after a reject or cancel.
function statusAfterClaimsChange(currentStatus, pendingCount) {
  if (currentStatus === 'claim_pending' && pendingCount === 0) return 'available';
  if (currentStatus === 'available' && pendingCount > 0) return 'claim_pending';
  return currentStatus;
}

// One CSV cell: wrap in quotes, double any quotes inside. Cells that start
// with = + - @ get a leading apostrophe so Excel doesn't run them as formulas.
function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

module.exports = {
  weekStart,
  toPublicItem,
  defaultPhotoPublic,
  claimBlockReason,
  lostBeforeFound,
  normaliseRoll,
  rollMatches,
  disposeBlockReason,
  statusAfterClaimsChange,
  csvCell,
};
