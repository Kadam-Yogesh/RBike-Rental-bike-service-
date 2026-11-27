const express = require('express');
const router = express.Router();
const { getBikes, addBike, getBikeById } = require('../controllers/bikeController');
const { protect, approvedOwner } = require('../middleware/authMiddleware');

router.get('/', getBikes);
router.get('/:id', protect, getBikeById);
router.post('/add', protect, approvedOwner, addBike);

module.exports = router;

