const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const app = express();
app.disable('x-powered-by');
const origins = (process.env.CORS_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
app.use(cors({ origin: origins.length ? origins : process.env.NODE_ENV !== 'production' }));
app.use(express.json({
    limit: '1mb',
    verify: (req, res, buffer) => {
        if (req.originalUrl.split('?')[0] === '/api/payments/webhook') {
            req.rawBody = Buffer.from(buffer);
        }
    }
}));
app.get('/api/health', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'unavailable' });
});
const mobileDirectory = path.join(__dirname, '../mobile/dist');
const frontendDirectory = path.join(__dirname, '../frontend');
const webDirectory = process.env.SERVE_MOBILE_WEB === 'true' && fs.existsSync(mobileDirectory)
    ? mobileDirectory : frontendDirectory;
app.use(express.static(webDirectory, { index: 'index.html' }));
const bikePhotoDirs = [
    path.join(__dirname, '../uploads/bikes'),
    path.join(__dirname, 'uploads/bikes'),
];
const bikePhotoStaticOpts = { dotfiles: 'deny', index: false, setHeaders: res => res.setHeader('X-Content-Type-Options', 'nosniff') };
for (const dir of bikePhotoDirs) {
    app.use('/bike-photos', express.static(dir, bikePhotoStaticOpts));
    app.use('/uploads/bikes', express.static(dir, bikePhotoStaticOpts));
}
app.use('/api/account', require('./routes/accountRoutes'));
app.use('/api/bike-photos', require('./routes/photoRoutes'));
// Identity uploads are not served as public static files.
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/bikes', require('./routes/bikeRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use('/api/rides', require('./routes/rideRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/subscriptions', require('./routes/subscriptionRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/mobile', require('./routes/mobileRoutes'));
app.use('/api', (req, res) => res.status(404).json({ message: 'API route not found.' }));
if (process.env.SERVE_MOBILE_WEB === 'true') {
    app.get('/{*path}', (req, res, next) => {
        if (path.extname(req.path) || !req.accepts('html')) return res.sendStatus(404);
        res.sendFile(path.join(webDirectory, 'index.html'), error => error && next(error));
    });
}
app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.name === 'MulterError') return res.status(400).json({ message: 'Choose at most two images, up to 5 MB each.' });
    if (error.name === 'CastError' || error.name === 'ValidationError' || error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid request data.' });
    console.error('Request failed:', error.name);
    res.status(500).json({ message: 'Unable to complete the request.' });
});
module.exports = app;
