const express = require('express');
const router = express.Router();
const { getBikes, addBike, getBikeById } = require('../controllers/bikeController');
const { protect, authorize, approvedOwner } = require('../middleware/authMiddleware');

router.get('/', getBikes);
router.get('/:id', protect, authorize('rider', 'partner', 'admin'), getBikeById);
router.post('/add', protect, authorize('partner', 'admin'), approvedOwner, addBike);

module.exports = router;

