// Loads environment variables once and exposes them as a single config object.
// Failing fast here is better than a confusing crash deep inside a request.
require('dotenv').config({ quiet: true });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/lostfound',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
};

if (!env.jwtSecret) {
  if (env.nodeEnv === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  // Development / test fallback so the app still starts locally.
  env.jwtSecret = 'dev-only-secret-change-me';
}

module.exports = env;
