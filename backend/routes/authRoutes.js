const express = require('express');
const router = express.Router();
const { register, login, sendOtp, verifyOtp } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);
router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, (req, res) => {
    const { _id, fullname, email, phone, address, role, ownerStatus, accountType } = req.user;
    const portal = role === 'admin' ? 'admin' : accountType === 'owner' || ['approved', 'pending'].includes(ownerStatus) ? 'partner' : 'rider';
    res.json({ _id, fullname, email, phone, address, role, accountType: accountType || 'user', ownerStatus: ownerStatus || 'none', portal });
});

module.exports = router;
