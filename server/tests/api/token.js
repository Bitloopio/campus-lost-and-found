const jwt = require('jsonwebtoken');

// Same token the API issues at login (tests/setup.js sets JWT_SECRET).
function signToken(userId) {
  return jwt.sign({ sub: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });
}

module.exports = { signToken };
