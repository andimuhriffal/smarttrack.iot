const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const authRoutes = require('./routes/auth.routes');

const {
    notFoundHandler,
    errorHandler
} = require('./middleware/error.middleware');

const app = express();

// =====================================
// BASIC MIDDLEWARE
// =====================================

app.use(helmet());

app.use(cors());

app.use(express.json());

app.use(
    express.urlencoded({
        extended: true
    })
);

app.use(morgan('dev'));

// =====================================
// HEALTH CHECK
// =====================================

app.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'SmartTrack Backend is running.'
    });
});

app.use('/api/auth', authRoutes);

// =====================================
// 404 HANDLER
// =====================================

app.use(notFoundHandler);

// =====================================
// GLOBAL ERROR HANDLER
// =====================================

app.use(errorHandler);

module.exports = app;