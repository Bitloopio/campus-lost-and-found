const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');
const { signToken } = require('./token');

let counter = 0;

// Create a user of any role straight in the database and return
// { user, auth } where auth is the ready-to-use Authorization header.
async function makeUser(role = 'student', overrides = {}) {
  counter += 1;
  const user = await User.create({
    name: `${role} ${counter}`,
    email: `${role}${counter}@example.com`,
    password: 'secret123',
    role,
    ...(role === 'student' ? { rollNumber: `23TST${String(counter).padStart(4, '0')}` } : {}),
    ...overrides,
  });
  return { user, auth: `Bearer ${signToken(user._id)}` };
}

// A collector logs an item through the API, as the app does.
async function logItem(collectorAuth, fields = {}) {
  const res = await request(app)
    .post('/api/items')
    .set('Authorization', collectorAuth)
    .field('category', fields.category || 'earphones')
    .field('area', fields.area || 'library')
    .field('colour', fields.colour || 'black')
    .field('exactSpot', fields.exactSpot || 'Reading room, table 4')
    .field('brand', fields.brand || 'boAt')
    .field('marks', fields.marks || 'Initials RS inside the case');
  if (res.status !== 201) throw new Error(`logItem failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data;
}

// A student claims an item through the API.
function claim(studentAuth, itemId, fields = {}) {
  return request(app)
    .post('/api/claims')
    .set('Authorization', studentAuth)
    .field('itemId', itemId)
    .field('lostPlace', fields.lostPlace || 'Reading room')
    .field('lostAt', fields.lostAt || new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString())
    .field('brandColour', fields.brandColour || 'boAt, black')
    .field('marks', fields.marks || 'My initials RS inside the case');
}

module.exports = { app, request, makeUser, logItem, claim };
