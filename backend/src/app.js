const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const authRoutes = require('./routes/auth.routes');
const assetRoutes = require('./routes/asset.routes');
const deviceRoutes = require('./routes/device.routes');
const assetPermissionRoutes = require('./routes/assetPermission.routes');
const assetLogRoutes = require('./routes/assetLog.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const reportsRoutes = require('./routes/reports.routes');
const rfidRoutes = require('./routes/rfid.routes');
const userRoutes = require('./routes/user.routes');
const assetDamageRoutes = require('./routes/assetDamage.routes');
const assetMaintenanceRoutes = require('./routes/assetMaintenance.routes');
const roomRoutes = require('./routes/room.routes');
const notificationRoutes = require('./routes/notification.routes');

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
app.use('/api/assets', assetRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/permissions', assetPermissionRoutes);
app.use('/api/logs', assetLogRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/rfid', rfidRoutes);
app.use('/api/users', userRoutes);
app.use('/api/damages', assetDamageRoutes);
app.use('/api/maintenances', assetMaintenanceRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/notifications', notificationRoutes);

// =====================================
// 404 HANDLER
// =====================================

app.use(notFoundHandler);

// =====================================
// GLOBAL ERROR HANDLER
// =====================================

app.use(errorHandler);

module.exports = app;