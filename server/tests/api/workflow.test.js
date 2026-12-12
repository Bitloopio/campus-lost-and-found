// The main journey: collector logs -> student claims -> desk approves -> handover.
const path = require('path');
const fs = require('fs');
const { app, request, makeUser, logItem, claim } = require('./helpers');
const Item = require('../../src/models/Item');
const Claim = require('../../src/models/Claim');

// A real 1x1 PNG, to test photo uploads.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);

let desk;
let collector;
let student;

beforeEach(async () => {
  desk = await makeUser('desk');
  collector = await makeUser('collector');
  student = await makeUser('student');
});

describe('logging an item', () => {
  it('saves the time and collector automatically and stores the photo', async () => {
    const before = Date.now();
    const res = await request(app)
      .post('/api/items')
      .set('Authorization', collector.auth)
      .field('category', 'bottle')
      .field('area', 'canteen')
      .field('foundAt', '2020-01-01T00:00:00Z') // ignored for collectors
      .attach('photo', PNG, 'bottle.png');

    expect(res.status).toBe(201);
    const item = res.body.data;
    expect(item.collectedBy).toBe(String(collector.user._id));
    expect(new Date(item.foundAt).getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(item.photoPath).toMatch(/^\/uploads\/[a-f0-9]{32}\.png$/);
    expect(item.photoPublic).toBe(true);

    const file = path.join(__dirname, '..', '..', item.photoPath);
    expect(fs.existsSync(file)).toBe(true);
    fs.unlinkSync(file);
  });

  it('hides photos of valuables by default', async () => {
    const item = await logItem(collector.auth, { category: 'phone' });
    expect(item.photoPublic).toBe(false);
  });

  it('rejects files that are not images', async () => {
    const res = await request(app)
      .post('/api/items')
      .set('Authorization', collector.auth)
      .field('category', 'bottle')
      .field('area', 'canteen')
      .attach('photo', Buffer.from('not an image'), { filename: 'x.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
  });

  it('rejects unknown categories and missing area', async () => {
    const res = await request(app).post('/api/items').set('Authorization', collector.auth).field('category', 'car');
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field)).toEqual(expect.arrayContaining(['category', 'area']));
  });

  it('does not let students log items', async () => {
    const res = await request(app).post('/api/items').set('Authorization', student.auth)
      .field('category', 'bottle').field('area', 'canteen');
    expect(res.status).toBe(403);
  });
});

describe('the public board', () => {
  it('never sends hidden details, the exact time or the collector to students', async () => {
    await logItem(collector.auth, { brand: 'SecretBrand', exactSpot: 'SecretSpot', marks: 'SecretMark' });
    const res = await request(app).get('/api/board').set('Authorization', student.auth);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/SecretBrand|SecretSpot|SecretMark/);
    expect(res.body.data[0]).not.toHaveProperty('foundAt');
    expect(res.body.data[0]).not.toHaveProperty('collectedBy');
    expect(res.body.data[0].foundWeek).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('filters by category', async () => {
    await logItem(collector.auth, { category: 'bottle' });
    await logItem(collector.auth, { category: 'keys' });
    const res = await request(app).get('/api/board?category=keys').set('Authorization', student.auth);
    expect(res.body.data.map((i) => i.category)).toEqual(['keys']);
  });
});

describe('claim -> approve -> handover', () => {
  it('runs the whole journey and records who did what', async () => {
    const item = await logItem(collector.auth);

    // Student claims
    const c = await claim(student.auth, item._id);
    expect(c.status).toBe(201);
    expect((await Item.findById(item._id)).status).toBe('claim_pending');

    // Desk sees it in the queue, next to the hidden details
    const queue = await request(app).get('/api/claims').set('Authorization', desk.auth);
    expect(queue.body.data).toHaveLength(1);
    const detail = await request(app).get(`/api/claims/${c.body.data._id}`).set('Authorization', desk.auth);
    expect(detail.body.data.item.hidden.brand).toBe('boAt');
    expect(detail.body.data.lostBeforeFound).toBe(true);

    // Desk approves
    const approve = await request(app).post(`/api/claims/${c.body.data._id}/approve`)
      .set('Authorization', desk.auth).send({ checks: { place: true, time: true, brandColour: true, marks: true } });
    expect(approve.status).toBe(200);
    expect((await Item.findById(item._id)).status).toBe('ready_to_collect');

    // Student sees "approved"
    const mine = await request(app).get('/api/claims/mine').set('Authorization', student.auth);
    expect(mine.body.data[0].status).toBe('approved');

    // Desk finds it by roll number at handover
    const lookup = await request(app).get(`/api/items/handover?roll=${student.user.rollNumber.toLowerCase()}`)
      .set('Authorization', desk.auth);
    expect(lookup.body.data.items).toHaveLength(1);

    // Handover needs the ID check and the right roll number
    const noId = await request(app).post(`/api/items/${item._id}/handover`).set('Authorization', desk.auth)
      .send({ idChecked: false, rollNumber: student.user.rollNumber });
    expect(noId.status).toBe(400);
    const wrongRoll = await request(app).post(`/api/items/${item._id}/handover`).set('Authorization', desk.auth)
      .send({ idChecked: true, rollNumber: '99XXX0000' });
    expect(wrongRoll.status).toBe(400);

    const done = await request(app).post(`/api/items/${item._id}/handover`).set('Authorization', desk.auth)
      .send({ idChecked: true, rollNumber: student.user.rollNumber });
    expect(done.status).toBe(200);

    const saved = await Item.findById(item._id);
    expect(saved.status).toBe('returned');
    expect(saved.returnedTo.rollNumber).toBe(student.user.rollNumber);
    expect(String(saved.returnedTo.by)).toBe(String(desk.user._id));
    expect(saved.history.map((h) => h.action)).toEqual(['logged', 'claim_received', 'claim_approved', 'returned']);
    expect((await Claim.findById(c.body.data._id)).status).toBe('collected');

    // A returned item is gone from the board
    const board = await request(app).get('/api/board').set('Authorization', student.auth);
    expect(board.body.data).toHaveLength(0);
  });

  it('closes the other claims when one is approved', async () => {
    const item = await logItem(collector.auth);
    const other = await makeUser('student');
    const c1 = await claim(student.auth, item._id);
    const c2 = await claim(other.auth, item._id);

    await request(app).post(`/api/claims/${c1.body.data._id}/approve`).set('Authorization', desk.auth).send({});
    const second = await Claim.findById(c2.body.data._id);
    expect(second.status).toBe('rejected');
    expect(second.rejectReason).toMatch(/Another claim/);
  });
});

describe('claim rules', () => {
  it('blocks a second claim by the same student on the same item', async () => {
    const item = await logItem(collector.auth);
    await claim(student.auth, item._id);
    const again = await claim(student.auth, item._id);
    expect(again.status).toBe(409);
  });

  it('allows at most 3 open claims per student', async () => {
    for (let i = 0; i < 3; i += 1) {
      const it = await logItem(collector.auth);
      expect((await claim(student.auth, it._id)).status).toBe(201);
    }
    const fourth = await logItem(collector.auth);
    const res = await claim(student.auth, fourth._id);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/at most 3/);
  });

  it('requires the hidden-detail answers', async () => {
    const item = await logItem(collector.auth);
    const res = await request(app).post('/api/claims').set('Authorization', student.auth).field('itemId', item._id);
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field)).toEqual(expect.arrayContaining(['lostPlace', 'lostAt', 'brandColour', 'marks']));
  });

  it('needs a reason to reject, and puts the item back on the board', async () => {
    const item = await logItem(collector.auth);
    const c = await claim(student.auth, item._id);

    const noReason = await request(app).post(`/api/claims/${c.body.data._id}/reject`).set('Authorization', desk.auth).send({});
    expect(noReason.status).toBe(400);

    const ok = await request(app).post(`/api/claims/${c.body.data._id}/reject`).set('Authorization', desk.auth)
      .send({ reason: 'The marks you described do not match.' });
    expect(ok.status).toBe(200);
    expect((await Item.findById(item._id)).status).toBe('available');

    const mine = await request(app).get('/api/claims/mine').set('Authorization', student.auth);
    expect(mine.body.data[0].rejectReason).toMatch(/marks/);
  });

  it('lets a student withdraw only their own pending claim', async () => {
    const item = await logItem(collector.auth);
    const c = await claim(student.auth, item._id);
    const stranger = await makeUser('student');

    expect((await request(app).delete(`/api/claims/${c.body.data._id}`).set('Authorization', stranger.auth)).status).toBe(404);
    expect((await request(app).delete(`/api/claims/${c.body.data._id}`).set('Authorization', student.auth)).status).toBe(200);
    expect((await Item.findById(item._id)).status).toBe('available');
  });
});

describe('register and disposal', () => {
  it('shows desk staff everything, with who collected it', async () => {
    await logItem(collector.auth, { brand: 'boAt' });
    const res = await request(app).get('/api/items').set('Authorization', desk.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.items[0].hidden.brand).toBe('boAt');
    expect(res.body.data.items[0].collectedBy.name).toBe(collector.user.name);
  });

  it('exports the register as CSV', async () => {
    await logItem(collector.auth);
    const res = await request(app).get('/api/items/export.csv').set('Authorization', desk.auth);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text).toMatch(/Collected by/);
  });

  it('exports the returned item with name, roll number and ID-checked in the CSV', async () => {
    const item = await logItem(collector.auth);
    const c = await claim(student.auth, item._id);
    await request(app).post(`/api/claims/${c.body.data._id}/approve`)
      .set('Authorization', desk.auth).send({});
    const done = await request(app).post(`/api/items/${item._id}/handover`)
      .set('Authorization', desk.auth)
      .send({ idChecked: true, rollNumber: student.user.rollNumber });
    expect(done.status).toBe(200);

    const res = await request(app).get('/api/items/export.csv').set('Authorization', desk.auth);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text).toMatch(/Returned to \(name\)/);
    expect(res.text).toMatch(/ID checked/);

    const returnedRow = res.text.split(/\r?\n/).find((line) => line.includes(student.user.rollNumber));
    expect(returnedRow).toBeDefined();
    expect(returnedRow).toContain(student.user.name);
    expect(returnedRow).toContain(student.user.rollNumber);
    expect(returnedRow).toMatch(/,"yes",/);
  });

  it('disposes only items unclaimed for 60+ days', async () => {
    const fresh = await logItem(collector.auth);
    const young = await request(app).post(`/api/items/${fresh._id}/dispose`).set('Authorization', desk.auth).send({});
    expect(young.status).toBe(400);

    await Item.updateOne({ _id: fresh._id }, { foundAt: new Date(Date.now() - 61 * 24 * 60 * 60 * 1000) });
    const old = await request(app).post(`/api/items/${fresh._id}/dispose`).set('Authorization', desk.auth)
      .send({ note: 'Donated' });
    expect(old.status).toBe(200);
    expect((await Item.findById(fresh._id)).status).toBe('disposed');
  });

  it('returns 400 for an invalid id and 404 for an unknown one', async () => {
    expect((await request(app).get('/api/items/not-an-id').set('Authorization', desk.auth)).status).toBe(400);
    expect((await request(app).get('/api/items/000000000000000000000000').set('Authorization', desk.auth)).status).toBe(404);
  });
});
