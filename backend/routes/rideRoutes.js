const express = require('express');
const router = express.Router();
const rideController = require('../controllers/rideController');
const { protect } = require('../middleware/authMiddleware');

// Public Search
router.get('/', (req, res, next) => {
    // Optional protection: if user is logged in, we use protect to get req.user
    // otherwise we just call the controller.
    next();
}, rideController.getRides);

// Protected routes
router.use(protect);

// Passenger APIs
router.post('/:id/request', rideController.requestToJoin);
router.get('/my-requests', rideController.getMyRequests);

// Driver APIs
router.post('/', rideController.offerRide);
router.get('/my-offered', rideController.getMyOfferedRides);
router.get('/incoming-requests', rideController.getIncomingRequests);
router.put('/requests/:id', rideController.manageRequest); // Approve/Reject
router.get('/earnings', rideController.getEarnings);

module.exports = router;
