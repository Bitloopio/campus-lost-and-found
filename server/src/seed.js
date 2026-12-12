// Fills an EMPTY database with demo accounts and items, so the app can be
// tried right away. Run with:  npm run seed
// It refuses to run if any users exist, so it never touches real data.
const mongoose = require('mongoose');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const User = require('./models/User');
const Item = require('./models/Item');
const Claim = require('./models/Claim');

const hoursAgo = (h) => new Date(Date.now() - h * 60 * 60 * 1000);
const daysAgo = (d) => hoursAgo(d * 24);

async function seed() {
  await connectDB(env.mongoUri);

  if ((await User.countDocuments()) > 0) {
    console.log('Database already has users. Seed skipped (it only fills an empty database).');
    return;
  }

  const [, ramesh, sunita, rahul] = await User.create([
    { name: 'S. Verma', email: 'desk@campus.test', password: 'desk123', role: 'desk' },
    { name: 'Ramesh', email: 'ramesh@campus.test', password: 'collect123', role: 'collector' },
    { name: 'Sunita', email: 'sunita@campus.test', password: 'collect123', role: 'collector' },
    { name: 'Rahul Singh', email: 'rahul@campus.test', password: 'student123', role: 'student', rollNumber: '23CSE1042' },
    { name: 'Ananya Rao', email: 'ananya@campus.test', password: 'student123', role: 'student', rollNumber: '24BBA0217' },
  ]);

  const log = (by) => [{ action: 'logged', by: by._id, at: new Date() }];
  const items = await Item.create([
    { category: 'earphones', title: '', area: 'library', colour: 'black', description: 'In-ear earphones in a round case',
      foundAt: hoursAgo(20), collectedBy: ramesh._id, photoPublic: true,
      hidden: { exactSpot: '2nd floor reading room, table 4', brand: 'boAt', marks: 'Scratch on the lid, initials RS inside the case' },
      history: log(ramesh) },
    { category: 'phone', area: 'main_gate', colour: 'black', foundAt: hoursAgo(3), collectedBy: ramesh._id, photoPublic: false,
      hidden: { exactSpot: 'Guard cabin bench', brand: 'Samsung', marks: 'Cracked corner, blue cover' }, history: log(ramesh) },
    { category: 'bottle', area: 'canteen', colour: 'blue', description: 'Steel water bottle',
      foundAt: hoursAgo(2), collectedBy: sunita._id, photoPublic: true,
      hidden: { exactSpot: 'Table near the counter', brand: 'Milton', marks: 'Sticker of a cat' }, history: log(sunita) },
    { category: 'stationery', title: 'Calculator', area: 'academic_block', colour: 'grey',
      foundAt: daysAgo(4), collectedBy: ramesh._id, photoPublic: true,
      hidden: { exactSpot: 'Exam hall 102, row 3', brand: 'Casio fx-991', marks: 'Name scratched on the back' }, history: log(ramesh) },
    { category: 'clothing', title: 'Cap', area: 'hostel', colour: 'black',
      foundAt: daysAgo(63), collectedBy: sunita._id, photoPublic: true,
      hidden: { exactSpot: 'Block C common room', brand: 'Puma', marks: '' }, history: log(sunita) },
  ]);

  // One claim waiting for the desk: Rahul says the earphones are his.
  await Claim.create({
    item: items[0]._id, student: rahul._id,
    lostPlace: '2nd floor reading room', lostAt: hoursAgo(21),
    brandColour: 'boAt, black', marks: 'Scratch on the lid; my initials RS inside the case in white pen',
  });
  items[0].status = 'claim_pending';
  items[0].addHistory('claim_received', rahul._id);
  await items[0].save();

  console.log('Seeded. Log in with:');
  console.log('  desk staff   desk@campus.test     / desk123');
  console.log('  collector    ramesh@campus.test   / collect123');
  console.log('  student      rahul@campus.test    / student123   (roll 23CSE1042)');
  console.log('  student      ananya@campus.test   / student123   (roll 24BBA0217)');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
