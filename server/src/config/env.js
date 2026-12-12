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

const PLACEHOLDER_JWT_SECRET = 'replace-with-a-long-random-string';
const MIN_JWT_SECRET_LENGTH = 32;

if (!env.jwtSecret) {
  if (env.nodeEnv !== 'test') {
    throw new Error('JWT_SECRET must be set');
  }
  // Only test mode may run without a configured secret.
  env.jwtSecret = 'test-only-fallback-jwt-secret-value';
} else if (env.jwtSecret === PLACEHOLDER_JWT_SECRET) {
  throw new Error(
    'JWT_SECRET is still the placeholder from .env.example; generate a real one (see .env.example)'
  );
} else if (env.jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
  throw new Error(
    `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters; see .env.example for how to generate one`
  );
}

module.exports = env;
