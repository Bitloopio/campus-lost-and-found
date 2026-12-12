// Runs before every API test file.
// Uses TEST_MONGO_URI from .env if set (a separate *_test database, e.g. on Atlas);
// otherwise starts a throwaway in-memory MongoDB.
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Set these BEFORE loading .env, so .env can't override them.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-jwt-secret-not-for-production';
require('dotenv').config({ quiet: true });

let mongo;

beforeAll(async () => {
  const uri = process.env.TEST_MONGO_URI;
  if (uri) {
    await mongoose.connect(uri);
    // Safety check: never wipe a real database.
    if (!mongoose.connection.name.endsWith('_test')) {
      throw new Error('TEST_MONGO_URI must point to a database whose name ends with _test');
    }
  } else {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  }
  // Build unique indexes (e.g. one claim per student per item) before tests use them.
  await mongoose.connection.syncIndexes();
}, 120000);

afterEach(async () => {
  // Clean slate between tests.
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});