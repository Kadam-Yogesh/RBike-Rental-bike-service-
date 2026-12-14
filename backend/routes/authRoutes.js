const express = require('express');
const router = express.Router();
const { register, login, sendOtp, verifyOtp } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');

const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 25,
    message: 'Too many authentication attempts. Please try again in 15 minutes.'
});

router.post('/send-otp', authLimiter, sendOtp);
router.post('/verify-otp', authLimiter, verifyOtp);
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.get('/me', protect, (req, res) => {
    const { _id, fullname, email, phone, address, role, ownerStatus, accountType } = req.user;
    const portal = role === 'admin' ? 'admin' : accountType === 'owner' || ['approved', 'pending'].includes(ownerStatus) ? 'partner' : 'rider';
    res.json({ _id, fullname, email, phone, address, role, accountType: accountType || 'user', ownerStatus: ownerStatus || 'none', portal });
});

module.exports = router;
