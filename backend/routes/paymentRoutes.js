const express = require('express');
const { protect, admin } = require('../middleware/authMiddleware');
const paymentController = require('../controllers/paymentController');
const router = express.Router();

router.post('/webhook', paymentController.webhook);
router.use(protect);
router.post('/orders', paymentController.createOrder);
router.post('/verify', paymentController.verifyPayment);
router.get('/booking/:bookingId', paymentController.getBookingPayment);
router.get('/my-payments', paymentController.getMyPayments);
router.get('/admin', admin, paymentController.getAdminPayments);

module.exports = router;
