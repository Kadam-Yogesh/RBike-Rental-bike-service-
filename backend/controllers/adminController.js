const User = require('../models/User');
const Bike = require('../models/Bike');
const Booking = require('../models/Booking');
const Ride = require('../models/Ride');
const JoinRequest = require('../models/JoinRequest');
const Payment = require('../models/Payment');

// --- Dual Approval System (Admin Side) ---

exports.getDriverApprovedRequests = async (req, res) => {
    try {
        const requests = await JoinRequest.find({ status: 'driver_approved' })
            .populate('passenger', 'fullname email phone')
            .populate('driver', 'fullname phone')
            .populate('ride', 'from to date time pricePerSeat seatsAvailable')
            .sort({ driverApprovedAt: 1 });
        res.json(requests);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.adminApproveRequest = async (req, res) => {
    try {
        const request = await JoinRequest.findById(req.params.id).populate('ride');
        
        if (!request) {
            return res.status(404).json({ message: 'Join request not found in database.' });
        }

        if (request.status !== 'driver_approved') {
            return res.status(400).json({ 
                message: `Invalid Status: Current status is '${request.status}'. Request must be approved by the Driver first.` 
            });
        }

        const ride = await Ride.findById(request.ride._id);
        if (!ride) {
            return res.status(404).json({ message: 'Associated Ride offer not found.' });
        }

        if (ride.seatsAvailable < request.seatsRequested) {
            return res.status(400).json({ 
                message: `Overbooked: Ride has ${ride.seatsAvailable} seats left, but passenger requested ${request.seatsRequested}.` 
            });
        }

        // FINAL STEP: Update Ride
        ride.seatsAvailable -= request.seatsRequested;
        ride.passengers.push(request.passenger);
        ride.totalEarnings = (ride.totalEarnings || 0) + (request.totalPrice ?? request.seatsRequested * ride.pricePerSeat);
        
        if (ride.seatsAvailable === 0) ride.status = 'full';
        
        await ride.save();

        // Update Request
        request.status = 'approved';
        request.adminApprovedAt = new Date();
        await request.save();

        res.json({ success: true, message: 'Final Admin Approval Successful', request });
    } catch (error) {
        console.error('Admin Approval Error:', error);
        res.status(500).json({ message: 'Internal Server Error: ' + error.message });
    }
};

exports.adminRejectRequest = async (req, res) => {
    try {
        const request = await JoinRequest.findOneAndUpdate(
            { _id: req.params.id, status: 'driver_approved' },
            { $set: { status: 'rejected' } },
            { returnDocument: 'after', runValidators: true }
        );
        if (!request) {
            const exists = await JoinRequest.exists({ _id: req.params.id });
            return res.status(exists ? 409 : 404).json({
                message: exists ? 'Only driver-approved requests can be rejected by an administrator.' : 'Join request not found.'
            });
        }
        res.json({ success: true, message: 'Request rejected by Admin', request });
    } catch (error) {
        if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid join request ID.' });
        res.status(500).json({ message: error.message });
    }
};

// --- General Admin Controllers ---

exports.getStats = async (req, res) => {
    try {
        const capturedPayments = await Payment.aggregate([
            { $match: { status: 'captured' } },
            { $group: { _id: null, totalPaise: { $sum: '$amount' } } }
        ]);
        const revenue = (capturedPayments[0]?.totalPaise || 0) / 100;

        const [users, rides, pendingOwners, bikes, bookings, pendingBookings, pendingBikes, pendingRides, pendingJoins] = await Promise.all([
            User.countDocuments(), Ride.countDocuments(), User.countDocuments({ ownerStatus: 'pending' }),
            Bike.countDocuments({ status: 'approved' }), Booking.countDocuments(), Booking.countDocuments({ status: 'pending' }),
            Bike.countDocuments({ status: 'pending' }), Ride.countDocuments({ adminStatus: 'pending' }), JoinRequest.countDocuments({ status: 'driver_approved' })
        ]);
        const stats = { users, totalUsers: users, rides, pendingOwners, bikes, totalBikes: bikes, bookings, pendingBookings, pendingBikes, pendingRides, pendingJoins, revenue };
        res.json(stats);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getUsers = async (req, res) => {
    try {
        const users = await User.find({}).select('-password');
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getRides = async (req, res) => {
    try {
        const rides = await Ride.find({})
            .populate('driver', 'fullname ownerStatus')
            .populate({ path: 'bike', select: 'title model bikeNumber status owner', populate: { path: 'owner', select: 'fullname ownerStatus' } })
            .sort({ createdAt: -1 });
        res.json(rides);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.reviewOwnerRide = async (req, res, decision = req.params.decision) => {
    try {
        if (!['approve', 'reject'].includes(decision)) return res.status(400).json({ message: 'Choose approve or reject.' });
        const ride = await Ride.findById(req.params.id).populate('driver', 'ownerStatus').populate('bike', 'status owner');
        if (!ride) return res.status(404).json({ message: 'Ride offer not found.' });
        if (ride.booking) return res.status(400).json({ message: 'Only Bike Owner offers need this review.' });
        if (ride.adminStatus !== 'pending') return res.status(409).json({ message: 'This owner ride offer has already been reviewed.' });
        if (decision === 'approve' && (!ride.driver || ride.driver.ownerStatus !== 'approved' || !ride.bike || ride.bike.status !== 'approved' || ride.bike.owner.toString() !== ride.driver._id.toString())) {
            return res.status(409).json({ message: 'The Bike Owner and their bike must remain approved before this offer can go live.' });
        }
        ride.adminStatus = decision === 'approve' ? 'approved' : 'rejected';
        await ride.save();
        res.json({ success: true, message: decision === 'approve' ? 'Owner ride offer approved.' : 'Owner ride offer rejected.', ride });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// --- Bookings Management (Admin Side) ---

exports.getBookings = async (req, res) => {
    try {
        const bookings = await Booking.find({})
            .populate('user', 'fullname email phone')
            .populate('bike', 'title model bikeNumber owner')
            .sort({ bookingDate: -1 });
        res.json(bookings);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.approveBooking = async (req, res) => {
    try {
        const existing = await Booking.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({ message: 'Booking not found.' });
        }
        if (existing.status !== 'pending') {
            return res.status(409).json({ message: 'Only pending bookings can be reviewed.' });
        }
        const docVerif = existing.documentVerification || {};
        if (docVerif.licenseStatus !== 'verified' || docVerif.aadhaarStatus !== 'verified') {
            return res.status(400).json({ message: 'Both Driving Licence and Aadhaar Card must be verified before approving this booking.' });
        }

        existing.status = 'approved';
        await existing.save();
        res.json({ success: true, message: 'Booking approved successfully', booking: existing });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.verifyBookingDocument = async (req, res) => {
    try {
        const { documentType, status, reason = '' } = req.body;
        if (!['license', 'aadhaar'].includes(documentType)) {
            return res.status(400).json({ message: 'Invalid documentType. Must be license or aadhaar.' });
        }
        if (!['pending', 'verified', 'rejected'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status. Must be pending, verified, or rejected.' });
        }
        const cleanReason = typeof reason === 'string' ? reason.trim() : '';
        if (status === 'rejected' && !cleanReason) {
            return res.status(400).json({ message: 'Please provide a rejection reason.' });
        }

        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }

        if (!booking.documentVerification) {
            booking.documentVerification = {
                licenseStatus: 'pending',
                aadhaarStatus: 'pending',
                licenseRejectionReason: '',
                aadhaarRejectionReason: ''
            };
        }

        if (documentType === 'license') {
            booking.documentVerification.licenseStatus = status;
            booking.documentVerification.licenseRejectionReason = status === 'rejected' ? cleanReason : '';
        } else {
            booking.documentVerification.aadhaarStatus = status;
            booking.documentVerification.aadhaarRejectionReason = status === 'rejected' ? cleanReason : '';
        }
        booking.documentVerification.reviewedBy = req.user._id;
        booking.documentVerification.reviewedAt = new Date();

        await booking.save();
        res.json({
            success: true,
            message: `${documentType === 'license' ? 'Driving Licence' : 'Aadhaar Card'} marked as ${status}.`,
            documentVerification: booking.documentVerification
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getBookingDocumentImage = async (req, res) => {
    try {
        const path = require('path');
        const fs = require('fs');
        const { id, docType } = req.params;
        if (!['license', 'aadhaar'].includes(docType)) {
            return res.status(400).json({ message: 'Invalid document type.' });
        }
        const booking = await Booking.findById(id).select('licenseImage aadhaarImage');
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }
        const rawPath = docType === 'license' ? booking.licenseImage : booking.aadhaarImage;
        if (!rawPath) {
            return res.status(404).json({ message: 'Document image not found.' });
        }
        const uploadsRoot = path.resolve(__dirname, '../../uploads');
        const cleanRel = rawPath.replace(/^[/\\]+/, '').replace(/^uploads[/\\]/, '');
        const resolved = path.resolve(uploadsRoot, cleanRel);
        if (!resolved.startsWith(uploadsRoot + path.sep) && resolved !== uploadsRoot) {
            return res.status(403).json({ message: 'Access denied.' });
        }
        if (fs.existsSync(resolved)) {
            res.set('Cache-Control', 'private, no-store');
            return res.sendFile(resolved);
        }

        // Fallback to MongoDB GridFS (bookingDocs bucket)
        const mongoose = require('mongoose');
        const filename = path.basename(cleanRel);
        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'bookingDocs' });
        const files = await bucket.find({ filename }).limit(1).toArray();
        if (!files.length) {
            return res.status(404).json({ message: 'Document file missing on server.' });
        }
        res.set('Content-Type', files[0].contentType || 'image/jpeg');
        res.set('Cache-Control', 'private, no-store');
        const stream = bucket.openDownloadStreamByName(filename);
        stream.on('error', () => res.status(404).end());
        stream.pipe(res);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.rejectBooking = async (req, res) => {
    try {
        const booking = await Booking.findOneAndUpdate(
            { _id: req.params.id, status: 'pending' },
            { $set: { status: 'rejected' } },
            { new: true, runValidators: true }
        );
        if (!booking) {
            const exists = await Booking.exists({ _id: req.params.id });
            return res.status(exists ? 409 : 404).json({ message: exists ? 'Only pending bookings can be reviewed.' : 'Booking not found.' });
        }
        res.json({ success: true, message: 'Booking rejected successfully', booking });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// --- Bike Fleet Management (Admin Side) ---

exports.getBikesAdmin = async (req, res) => {
    try {
        const bikes = await Bike.find({})
            .populate('owner', 'fullname email phone')
            .sort({ createdAt: -1 });
        res.json(bikes);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.approveBike = async (req, res) => {
    try {
        const bike = await Bike.findById(req.params.id);
        if (!bike) {
            return res.status(404).json({ message: 'Bike not found.' });
        }
        bike.status = 'approved';
        await bike.save();
        res.json({ success: true, message: 'Bike approved and added to fleet.', bike });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.rejectBike = async (req, res) => {
    try {
        const bike = await Bike.findById(req.params.id);
        if (!bike) {
            return res.status(404).json({ message: 'Bike not found.' });
        }
        bike.status = 'rejected';
        await bike.save();
        res.json({ success: true, message: 'Bike submission rejected.', bike });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.deleteBike = async (req, res) => {
    try {
        const bike = await Bike.findByIdAndDelete(req.params.id);
        if (!bike) {
            return res.status(404).json({ message: 'Bike not found.' });
        }
        res.json({ success: true, message: 'Bike removed from database.' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// --- User Management (Admin Side) ---

exports.deleteUser = async (req, res) => {
    try {
        // Prevent self deletion
        if (req.params.id === req.user._id.toString()) {
            return res.status(400).json({ message: 'You cannot delete your own admin account!' });
        }
        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }
        res.json({ success: true, message: 'User deleted successfully.' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
