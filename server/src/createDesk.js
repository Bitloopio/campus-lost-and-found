// Creates the FIRST desk-staff account on a real (non-demo) database.
// Staff accounts can only be added by desk staff from the Staff page, so
// somebody has to exist first. Run once from the server folder:
//
//   npm run create-desk -- "Your Name" you@college.edu yourPassword
//
// After that, log in as this account and add everyone else from the app.
const mongoose = require('mongoose');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const User = require('./models/User');

async function createDesk() {
  const [name, email, password] = process.argv.slice(2);
  if (!name || !email || !password) {
    console.log('Usage: npm run create-desk -- "Full Name" email password');
    process.exitCode = 1;
    return;
  }

  await connectDB(env.mongoUri);

  if (await User.exists({ email: email.toLowerCase() })) {
    console.log(`An account with ${email} already exists. Nothing changed.`);
    process.exitCode = 1;
    return;
  }

  // User.create runs the model's validation and hashes the password.
  const user = await User.create({ name, email, password, role: 'desk' });
  console.log(`Desk account created for ${user.name} <${user.email}>. Log in and add staff from the Staff page.`);
}

createDesk()
  .catch((err) => {
    console.error('Could not create the desk account:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());