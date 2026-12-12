const { app, request, makeUser } = require('./helpers');
const User = require('../../src/models/User');

const student = { name: 'Rahul Singh', email: 'Rahul@Example.com', password: 'secret123', rollNumber: '23cse1042' };

describe('POST /api/auth/register', () => {
  it('creates a student, hashes the password and stores the roll number in capitals', async () => {
    const res = await request(app).post('/api/auth/register').send(student);

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('student');
    expect(res.body.data.user.rollNumber).toBe('23CSE1042');
    expect(res.body.data.user.password).toBeUndefined();

    const saved = await User.findOne({ email: 'rahul@example.com' }).select('+password');
    expect(saved.password).not.toBe('secret123');
  });

  it('cannot be used to make a staff account', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...student, role: 'desk' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('student');
  });

  it('rejects missing fields with per-field details', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'bad' });
    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password', 'rollNumber']));
  });

  it('returns 409 for a duplicate email or roll number', async () => {
    await request(app).post('/api/auth/register').send(student);
    const sameEmail = await request(app).post('/api/auth/register').send({ ...student, rollNumber: '23CSE9999' });
    const sameRoll = await request(app).post('/api/auth/register').send({ ...student, email: 'other@example.com' });
    expect(sameEmail.status).toBe(409);
    expect(sameRoll.status).toBe(409);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with the right password and gives the same 401 otherwise', async () => {
    await request(app).post('/api/auth/register').send(student);

    const ok = await request(app).post('/api/auth/login').send({ email: student.email, password: 'secret123' });
    const wrong = await request(app).post('/api/auth/login').send({ email: student.email, password: 'nope123' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'x@example.com', password: 'secret123' });

    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toEqual(expect.any(String));
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });
});

describe('roles', () => {
  it('needs a login', async () => {
    expect((await request(app).get('/api/board')).status).toBe(401);
  });

  it('stops students and collectors from desk-only routes', async () => {
    const s = await makeUser('student');
    const c = await makeUser('collector');
    for (const auth of [s.auth, c.auth]) {
      expect((await request(app).get('/api/items').set('Authorization', auth)).status).toBe(403);
      expect((await request(app).get('/api/claims').set('Authorization', auth)).status).toBe(403);
    }
  });

  it('lets desk staff create collector accounts', async () => {
    const d = await makeUser('desk');
    const res = await request(app).post('/api/users/staff').set('Authorization', d.auth)
      .send({ name: 'Ramesh', email: 'ramesh@example.com', password: 'secret123', role: 'collector' });
    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe('collector');
  });
});
