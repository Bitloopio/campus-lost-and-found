// Unit tests for the business rules. No database needed: run with  npm run test:unit
const rules = require('../../src/services/rules');

const baseItem = {
  _id: 'i1',
  category: 'earphones',
  title: '',
  area: 'library',
  colour: 'black',
  description: 'In-ear earphones',
  photoPath: '/uploads/a.jpg',
  photoPublic: true,
  foundAt: new Date('2026-12-11T10:35:00Z'), // a Friday
  status: 'available',
  hidden: { exactSpot: 'table 4', brand: 'boAt', marks: 'RS inside' },
  collectedBy: 'u1',
};

describe('toPublicItem', () => {
  it('never exposes staff-only fields', () => {
    const pub = rules.toPublicItem(baseItem);
    expect(pub).not.toHaveProperty('hidden');
    expect(pub).not.toHaveProperty('foundAt');
    expect(pub).not.toHaveProperty('collectedBy');
    expect(JSON.stringify(pub)).not.toMatch(/boAt|table 4|RS inside/);
  });

  it('shows only the week the item was found', () => {
    expect(rules.toPublicItem(baseItem).foundWeek).toBe('2026-12-07'); // that Monday
  });

  it('hides the photo when the photo is not public', () => {
    expect(rules.toPublicItem({ ...baseItem, photoPublic: false }).photoPath).toBeNull();
    expect(rules.toPublicItem({ ...baseItem, photoPublic: false }).photoHidden).toBe(true);
    expect(rules.toPublicItem(baseItem).photoPath).toBe('/uploads/a.jpg');
  });

  it('reports items still at the office as at_office and others as closed', () => {
    expect(rules.toPublicItem({ ...baseItem, status: 'claim_pending' }).status).toBe('at_office');
    expect(rules.toPublicItem({ ...baseItem, status: 'returned' }).status).toBe('closed');
  });
});

describe('weekStart', () => {
  it('returns the Monday for any day of that week', () => {
    expect(rules.weekStart('2026-12-07T00:00:00Z')).toBe('2026-12-07'); // Monday
    expect(rules.weekStart('2026-12-13T23:00:00Z')).toBe('2026-12-07'); // Sunday
  });
});

describe('defaultPhotoPublic', () => {
  it('hides photos of valuables by default', () => {
    expect(rules.defaultPhotoPublic('phone')).toBe(false);
    expect(rules.defaultPhotoPublic('id_card')).toBe(false);
    expect(rules.defaultPhotoPublic('bottle')).toBe(true);
  });
});

describe('claimBlockReason', () => {
  const ok = { itemStatus: 'available', alreadyClaimed: false, openClaimCount: 0 };

  it('allows a normal claim, also when others are already claiming', () => {
    expect(rules.claimBlockReason(ok)).toBeNull();
    expect(rules.claimBlockReason({ ...ok, itemStatus: 'claim_pending' })).toBeNull();
  });

  it('blocks items that are no longer at the office', () => {
    for (const s of ['ready_to_collect', 'returned', 'disposed']) {
      expect(rules.claimBlockReason({ ...ok, itemStatus: s })).toMatch(/no longer/);
    }
  });

  it('blocks a second claim on the same item', () => {
    expect(rules.claimBlockReason({ ...ok, alreadyClaimed: true })).toMatch(/already/);
  });

  it('blocks more than 3 open claims', () => {
    expect(rules.claimBlockReason({ ...ok, openClaimCount: 2 })).toBeNull();
    expect(rules.claimBlockReason({ ...ok, openClaimCount: 3 })).toMatch(/at most 3/);
  });
});

describe('lostBeforeFound', () => {
  const found = '2026-12-11T10:30:00Z';
  it('is true when lost before found (with 1 hour of slack)', () => {
    expect(rules.lostBeforeFound('2026-12-11T09:30:00Z', found)).toBe(true);
    expect(rules.lostBeforeFound('2026-12-11T11:15:00Z', found)).toBe(true);
  });
  it('is false when "lost" clearly after it was found', () => {
    expect(rules.lostBeforeFound('2026-12-12T09:00:00Z', found)).toBe(false);
  });
});

describe('rollMatches', () => {
  it('ignores case and spaces', () => {
    expect(rules.rollMatches(' 23cse 1042', '23CSE1042')).toBe(true);
  });
  it('rejects different or empty roll numbers', () => {
    expect(rules.rollMatches('23CSE1043', '23CSE1042')).toBe(false);
    expect(rules.rollMatches('', '')).toBe(false);
  });
});

describe('disposeBlockReason', () => {
  const now = new Date('2026-12-12T00:00:00Z');
  it('allows unclaimed items older than 60 days', () => {
    expect(rules.disposeBlockReason({ status: 'available', foundAt: '2026-10-01T00:00:00Z' }, now)).toBeNull();
  });
  it('blocks young items and items someone is claiming', () => {
    expect(rules.disposeBlockReason({ status: 'available', foundAt: '2026-12-01T00:00:00Z' }, now)).toMatch(/60 days/);
    expect(rules.disposeBlockReason({ status: 'claim_pending', foundAt: '2026-10-01T00:00:00Z' }, now)).toMatch(/unclaimed/);
  });
});

describe('statusAfterClaimsChange', () => {
  it('goes back to available when no claims are left', () => {
    expect(rules.statusAfterClaimsChange('claim_pending', 0)).toBe('available');
  });
  it('stays claim_pending while claims are waiting', () => {
    expect(rules.statusAfterClaimsChange('claim_pending', 1)).toBe('claim_pending');
  });
  it('does not touch items that are ready or returned', () => {
    expect(rules.statusAfterClaimsChange('ready_to_collect', 0)).toBe('ready_to_collect');
  });
});

describe('csvCell', () => {
  it('quotes and escapes values', () => {
    expect(rules.csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(rules.csvCell(null)).toBe('""');
  });
  it('neutralises spreadsheet formulas', () => {
    expect(rules.csvCell('=SUM(A1)')).toBe('"\'=SUM(A1)"');
  });
});
