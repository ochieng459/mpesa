const express = require('express');
require('express-async-errors');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const routes = require('./routes');
const userRoutes = require('./routes/userRoutes'); // ✅ added
const { errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(morgan('combined'));

// ✅ Add user routes first
app.use('/api/users', userRoutes);

// ✅ Then existing routes
app.use('/api', routes);

// Health check
app.get('/', (req, res) => res.send('M-Pesa Verifier API'));

app.use(errorHandler);

module.exports = app;
