const Ride = require('../models/Ride');
const JoinRequest = require('../models/JoinRequest');
const Booking = require('../models/Booking');
const Bike = require('../models/Bike');
const { computeRideRoute } = require('../services/googleRoutes');
const Subscription = require('../models/Subscription');
const { passengerPrice, reserveRide } = require('../services/subscriptions');

// --- Passenger APIs ---

exports.getRides = async (req, res) => {
    try {
        const { from, to, date } = req.query;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        let query = { 
            status: 'open', 
            adminStatus: 'approved',
            seatsAvailable: { $gt: 0 },
            date: { $gte: today }
        };

        if (from) query.from = { $regex: from, $options: 'i' };
        if (to) query.to = { $regex: to, $options: 'i' };
        if (date) {
            const searchDate = new Date(date);
            if (!Number.isFinite(searchDate.getTime())) return res.status(400).json({ success: false, message: 'Enter a valid travel date.' });
            const searchStart = new Date(searchDate);
            const searchEnd = new Date(searchDate);
            searchStart.setHours(0, 0, 0, 0);
            searchEnd.setHours(23, 59, 59, 999);
            query.date = {
                $gte: new Date(Math.max(today.getTime(), searchStart.getTime())),
                $lte: searchEnd
            };
        }

        if (req.user) query.driver = { $ne: req.user._id };

        const rides = await Ride.find(query).populate('driver', 'fullname').sort({ date: 1, time: 1 });
        res.json({ success: true, rides });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.requestToJoin = async (req, res) => {
    try {
        const { seatsRequested } = req.body;
        if (!Number.isSafeInteger(seatsRequested) || seatsRequested < 1) return res.status(400).json({ message: 'Select a valid number of seats.' });
        const ride = await Ride.findById(req.params.id);

        if (!ride) return res.status(404).json({ message: 'Ride not found' });
        if (ride.status !== 'open' || ride.adminStatus !== 'approved') return res.status(409).json({ message: 'This ride is unavailable.' });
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
            seatsRequested,
            ...await passengerPrice(req.user._id, seatsRequested * ride.pricePerSeat)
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
    let allowance;
    let published = false;
    try {
        const { from, to, date, time, seats, pricePerSeat, bikeId } = req.body;
        if (typeof from !== 'string' || !from.trim() || from.trim().length > 160 ||
            typeof to !== 'string' || !to.trim() || to.trim().length > 160 ||
            from.trim().toLocaleLowerCase() === to.trim().toLocaleLowerCase() ||
            typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
            !Number.isSafeInteger(seats) || seats !== 1 ||
            !Number.isFinite(pricePerSeat) || pricePerSeat < 0) {
            return res.status(400).json({ message: 'Provide a different starting point and destination, a valid date and time, one passenger seat, and a fare of zero or more.' });
        }
        const departureDate = new Date(`${date}T00:00:00.000Z`);
        if (!Number.isFinite(departureDate.getTime()) || departureDate.toISOString().slice(0, 10) !== date) {
            return res.status(400).json({ message: 'Enter a real departure date.' });
        }
        const firstBookableDay = new Date();
        firstBookableDay.setHours(0, 0, 0, 0);
        if (departureDate < firstBookableDay) return res.status(400).json({ message: 'The departure date must be today or later.' });

        const isOwnerAccount = req.user.accountType === 'owner' || ['approved', 'pending'].includes(req.user.ownerStatus);
        let bike;
        let bookingId;
        if (isOwnerAccount) {
            if (req.user.ownerStatus !== 'approved') {
                return res.status(403).json({ success: false, message: 'Administrator-approved Bike Owner access is required to publish a ride.' });
            }
            if (typeof bikeId !== 'string' || !/^[a-f\d]{24}$/i.test(bikeId)) {
                return res.status(400).json({ success: false, message: 'Choose one of your approved bikes for this ride.' });
            }
            bike = await Bike.findOne({ _id: bikeId, owner: req.user._id, status: 'approved' });
            if (!bike) {
                return res.status(403).json({ success: false, message: 'Choose a bike that is approved and listed on your Bike Owner account.' });
            }
        } else {
            const activeBooking = await Booking.findOne({
                user: req.user._id,
                status: 'approved'
            }).populate('bike');

            if (!activeBooking) {
                return res.status(403).json({
                    success: false,
                    message: 'An approved bike booking is required before you can publish a ride.'
                });
            }

            if (!activeBooking.bike) {
                return res.status(409).json({ success: false, message: 'The bike for your approved booking is no longer available. Please contact support.' });
            }
            bike = activeBooking.bike;
            bookingId = activeBooking._id;
        }

        const origin = from.trim();
        const destination = to.trim();
        // Route geometry is optional metadata. A Maps outage or bad API key must
        // not prevent an otherwise valid ride from being published.
        let route;
        try {
            route = await computeRideRoute(origin, destination);
        } catch {
            console.warn('Ride route preview unavailable; publishing without it.');
        }
        allowance = await reserveRide(req.user._id);
        if (!allowance) return res.status(403).json({ code: 'SUBSCRIPTION_REQUIRED', message: 'An active User membership with remaining publishing credits is required. Visit Memberships to subscribe.' });
        const ride = await Ride.create({
            driver: req.user._id,
            bike: bike._id,
            ...(bookingId ? { booking: bookingId } : {}),
            bikeDetails: {
                model: bike.title,
                number: bike.bikeNumber || 'TBD'
            },
            route: route || undefined,
            from: origin, to: destination, date, time,
            seatsTotal: seats,
            seatsAvailable: seats,
            pricePerSeat,
            adminStatus: isOwnerAccount ? 'pending' : 'approved'
        });
        published = true;
        res.status(201).json({
            success: true,
            message: isOwnerAccount ? 'Ride submitted for operational review. It will appear to passengers after approval.' : 'Ride published and available to other users.',
            ride
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    } finally {
        if (allowance && !published) await Subscription.updateOne({ _id: allowance._id, ridesUsed: { $gt: 0 } }, { $inc: { ridesUsed: -1 } });
    }
};

exports.getMyOfferedRides = async (req, res) => {
    try {
        const rides = await Ride.find({ driver: req.user._id }).populate('driver', 'fullname').sort({ createdAt: -1 });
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
