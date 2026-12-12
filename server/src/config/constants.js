// Fixed lists used across the app. The React app has the same keys and
// translates them (English / Hindi), so the API only ever stores keys.

const ROLES = ['student', 'collector', 'desk'];

const CATEGORIES = [
  'phone', 'earphones', 'bottle', 'bag', 'id_card',
  'keys', 'book', 'stationery', 'clothing', 'other',
];

// Valuables get "photo hidden from students" by default.
const VALUABLE_CATEGORIES = ['phone', 'id_card', 'keys', 'bag'];

const AREAS = [
  'library', 'canteen', 'main_gate', 'academic_block',
  'hostel', 'sports', 'admin_block', 'other',
];

const COLOURS = ['black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'multi', 'other'];

// Item life cycle:
//   available -> claim_pending -> ready_to_collect -> returned
//   available -> disposed (after DISPOSE_AFTER_DAYS)
//   claim_pending -> available (when every claim was rejected or cancelled)
const ITEM_STATUSES = ['available', 'claim_pending', 'ready_to_collect', 'returned', 'disposed'];

// Claim life cycle: pending -> approved -> collected, or pending -> rejected / cancelled
const CLAIM_STATUSES = ['pending', 'approved', 'rejected', 'cancelled', 'collected'];

const MAX_OPEN_CLAIMS = 3; // per student, at the same time
const DISPOSE_AFTER_DAYS = 60;

module.exports = {
  ROLES,
  CATEGORIES,
  VALUABLE_CATEGORIES,
  AREAS,
  COLOURS,
  ITEM_STATUSES,
  CLAIM_STATUSES,
  MAX_OPEN_CLAIMS,
  DISPOSE_AFTER_DAYS,
};
