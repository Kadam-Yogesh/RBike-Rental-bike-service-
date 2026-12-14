const express = require('express');
const router = express.Router();
const { createBooking, getUserBookings, getBookingById, reuploadBookingDocuments } = require('../controllers/bookingController');
const { protect, authorize } = require('../middleware/authMiddleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { validateBookingImages } = require('../services/documentValidation');

// Ensure uploads directory exists and prevent server crash if it fails
const uploadDir = 'uploads';
try {
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }
} catch (error) {
    console.error('Failed to create uploads directory:', error);
}

// Configure Multer
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/');
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024, files: 2 },
    fileFilter: (req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype))
});

router.post('/', protect, authorize('rider'), upload.fields([
    { name: 'licenseImage', maxCount: 1 },
    { name: 'aadhaarImage', maxCount: 1 }
]), validateBookingImages, createBooking);
router.get('/my-bookings', protect, authorize('rider'), getUserBookings);
router.put('/:id/documents', protect, authorize('rider'), upload.fields([
    { name: 'licenseImage', maxCount: 1 },
    { name: 'aadhaarImage', maxCount: 1 }
]), reuploadBookingDocuments);
router.get('/:id', protect, authorize('rider', 'partner', 'admin'), getBookingById);

module.exports = router;
