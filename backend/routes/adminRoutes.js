const express = require('express');
const router = express.Router();
const {
    getStats,
    getUsers,
    getRides,
    reviewOwnerRide,
    getDriverApprovedRequests,
    adminApproveRequest,
    adminRejectRequest,
    getBookings,
    approveBooking,
    rejectBooking,
    verifyBookingDocument,
    getBookingDocumentImage,
    getBikesAdmin,
    approveBike,
    rejectBike,
    deleteBike,
    deleteUser
} = require('../controllers/adminController');
const { protect, admin } = require('../middleware/authMiddleware');

router.use(protect);
router.use(admin);

// Dashboard
router.get('/stats', getStats);
router.get('/users', getUsers);
router.get('/rides', getRides);
router.put('/rides/:id/approve', (req, res) => reviewOwnerRide(req, res, 'approve'));
router.put('/rides/:id/reject', (req, res) => reviewOwnerRide(req, res, 'reject'));

// Bookings Management
router.get('/bookings', getBookings);
router.put('/bookings/:id/approve', approveBooking);
router.put('/bookings/:id/reject', rejectBooking);
router.put('/bookings/:id/documents', verifyBookingDocument);
router.get('/bookings/:id/documents/:docType', getBookingDocumentImage);

// Bike Management
router.get('/bikes', getBikesAdmin);
router.put('/bikes/:id/approve', approveBike);
router.put('/bikes/:id/reject', rejectBike);
router.delete('/bikes/:id', deleteBike);

// User Management
router.delete('/users/:id', deleteUser);

// Dual Approval - Stage 2 (Ride Sharing)
router.get('/requests/driver-approved', getDriverApprovedRequests);
router.put('/requests/:id/approve', adminApproveRequest);
router.put('/requests/:id/reject', adminRejectRequest);

module.exports = router;
