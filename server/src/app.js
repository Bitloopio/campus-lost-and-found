// Builds the Express app without starting it.
// Keeping this separate from server.js lets the tests import the app
// and call it with Supertest, without opening a real port.
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { UPLOAD_DIR } = require('./middleware/upload');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Photos may be shown by a front end on another domain once deployed.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.clientUrl }));
app.use(express.json({ limit: '100kb' }));
if (env.nodeEnv === 'development') app.use(morgan('dev'));

// Uploaded photos. File names are random, so they can't be guessed.
app.use('/uploads', express.static(UPLOAD_DIR, { fallthrough: false, maxAge: '7d' }));

app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/board', require('./routes/board.routes'));
app.use('/api/items', require('./routes/item.routes'));
app.use('/api/claims', require('./routes/claim.routes'));
app.use('/api/users', require('./routes/user.routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
