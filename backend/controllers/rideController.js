const Ride = require('../models/Ride');
const JoinRequest = require('../models/JoinRequest');
const Booking = require('../models/Booking');
const { computeRideRoute } = require('../services/googleRoutes');

// --- Passenger APIs ---

exports.getRides = async (req, res) => {
    try {
        const { from, to, date } = req.query;
        let query = { 
            status: 'open', 
            adminStatus: 'approved',
            seatsAvailable: { $gt: 0 }
        };

        if (from) query.from = { $regex: from, $options: 'i' };
        if (to) query.to = { $regex: to, $options: 'i' };
        if (date) {
            const searchDate = new Date(date);
            query.date = {
                $gte: new Date(searchDate.setHours(0,0,0,0)),
                $lte: new Date(searchDate.setHours(23,59,59,999))
            };
        }

        if (req.user) query.driver = { $ne: req.user._id };

        const rides = await Ride.find(query).populate('driver', 'fullname phone');
        res.json({ success: true, rides });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.requestToJoin = async (req, res) => {
    try {
        const { seatsRequested } = req.body;
        const ride = await Ride.findById(req.params.id);

        if (!ride) return res.status(404).json({ message: 'Ride not found' });
        if (ride.driver.toString() === req.user._id.toString()) {
            return res.status(400).json({ message: 'You cannot join your own ride' });
        }
        if (ride.seatsAvailable < seatsRequested) {
            return res.status(400).json({ message: 'Not enough seats available' });
        }

        const existing = await JoinRequest.findOne({ 
            ride: ride._id, 
            passenger: req.user._id,
            status: { $in: ['pending', 'driver_approved'] }
        });
        if (existing) return res.status(400).json({ message: 'Request already pending or approved by driver' });

        const request = await JoinRequest.create({
            ride: ride._id,
            driver: ride.driver,
            passenger: req.user._id,
            seatsRequested
        });

        res.status(201).json({ success: true, request });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getMyRequests = async (req, res) => {
    try {
        const requests = await JoinRequest.find({ passenger: req.user._id })
            .populate({
                path: 'ride',
                populate: { path: 'driver', select: 'fullname phone' }
            })
            .sort({ createdAt: -1 });
        res.json({ success: true, requests });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// --- Driver APIs ---

exports.offerRide = async (req, res) => {
    try {
        const { from, to, date, time, seats, pricePerSeat } = req.body;

        const activeBooking = await Booking.findOne({
            user: req.user._id,
            status: 'approved'
        }).populate('bike');

        if (!activeBooking) {
            return res.status(403).json({ 
                success: false, 
                message: 'You must have an approved bike booking to offer a ride.' 
            });
        }

        const route = await computeRideRoute(from, to);
        const ride = await Ride.create({
            driver: req.user._id,
            bike: activeBooking.bike._id,
            booking: activeBooking._id,
            bikeDetails: {
                model: activeBooking.bike.title,
                number: activeBooking.bikeNumber || 'TBD'
            },
            route: route || undefined,
            from, to, date, time,
            seatsTotal: seats,
            seatsAvailable: seats,
            pricePerSeat,
            adminStatus: 'approved'
        });

        res.status(201).json({ success: true, ride });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getMyOfferedRides = async (req, res) => {
    try {
        const rides = await Ride.find({ driver: req.user._id }).sort({ createdAt: -1 });
        res.json({ success: true, rides });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getIncomingRequests = async (req, res) => {
    try {
        // Driver sees both pending and driver_approved (waiting for admin)
        const requests = await JoinRequest.find({ 
            driver: req.user._id, 
            status: { $in: ['pending', 'driver_approved', 'approved'] } 
        })
        .populate('passenger', 'fullname email phone')
        .populate('ride', 'from to date')
        .sort({ createdAt: -1 });
        res.json({ success: true, requests });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Driver Approval (Stage 1)
// @route   PUT /api/rides/requests/:id
exports.manageRequest = async (req, res) => {
    try {
        const { status } = req.body; // 'approved' or 'rejected'
        const request = await JoinRequest.findById(req.params.id);

        if (!request) return res.status(404).json({ message: 'Request not found' });
        if (request.driver.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        // Real World Logic: Driver approval moves it to 'driver_approved'
        if (status === 'approved') {
            request.status = 'driver_approved';
            request.driverApprovedAt = new Date();
        } else {
            request.status = 'rejected';
        }

        await request.save();
        res.json({ success: true, request, message: status === 'approved' ? 'Approved by Driver. Waiting for Admin Approval.' : 'Rejected' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getEarnings = async (req, res) => {
    try {
        const rides = await Ride.find({ driver: req.user._id });
        const summary = {
            totalEarnings: rides.reduce((acc, r) => acc + (r.totalEarnings || 0), 0),
            totalPassengers: rides.reduce((acc, r) => acc + (r.passengers.length || 0), 0),
            rideCount: rides.length
        };
        res.json({ success: true, summary });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
