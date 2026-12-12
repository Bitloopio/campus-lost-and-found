// Must match server/src/config/constants.js. Labels come from the
// translation files (category.*, area.*, colour.*, status.*).
export const CATEGORIES = ['phone', 'earphones', 'bottle', 'bag', 'id_card', 'keys', 'book', 'stationery', 'clothing', 'other'];
export const VALUABLE_CATEGORIES = ['phone', 'id_card', 'keys', 'bag'];
export const AREAS = ['library', 'canteen', 'main_gate', 'academic_block', 'hostel', 'sports', 'admin_block', 'other'];
export const ITEM_STATUSES = ['available', 'claim_pending', 'ready_to_collect', 'returned', 'disposed'];

// Colour circles in the quick log. `swatch` is what the circle looks like.
export const COLOURS = [
  { key: 'black', swatch: '#1A1D21' },
  { key: 'white', swatch: '#FFFFFF' },
  { key: 'grey', swatch: '#9AA0A6' },
  { key: 'blue', swatch: '#2F5FD0' },
  { key: 'red', swatch: '#C8372D' },
  { key: 'green', swatch: '#2E8B57' },
  { key: 'yellow', swatch: '#E8B931' },
  { key: 'multi', swatch: 'conic-gradient(#C8372D, #E8B931, #2E8B57, #2F5FD0, #C8372D)' },
];

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
