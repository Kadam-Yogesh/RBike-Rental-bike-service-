const Booking = require('../models/Booking');
const Bike = require('../models/Bike');
const User = require('../models/User');
const { passengerPrice } = require('../services/subscriptions');
const { getAdminEmails, notifyAdminNewBooking } = require('../services/emailService');

// @desc    Create a new booking
// @route   POST /api/bookings
// @access  Private
exports.createBooking = async (req, res) => {
    try {
        const { bikeId, pricingType, duration, licenseNumber, phoneNumber } = req.body;
        
        // 1. Validation
        if (!['hourly', 'daily', 'weekly', 'monthly'].includes(pricingType)) {
            return res.status(400).json({ message: 'Invalid pricing type' });
        }
        if (!Number.isSafeInteger(Number(duration)) || Number(duration) < 1 || Number(duration) > 365) {
            return res.status(400).json({ message: 'Duration must be at least 1' });
        }

        // Check for uploaded files
        if (!req.files || !req.files.licenseImage || !req.files.aadhaarImage) {
            return res.status(400).json({ message: 'License and Aadhaar images are required' });
        }

        // 2. Ensure bike exists
        const bike = await Bike.findById(bikeId).populate('owner', 'fullname phone email address');
        if (!bike) {
            return res.status(404).json({ message: 'Bike not found' });
        }
        if (bike.status !== 'approved' || !bike.isAvailable || !bike.owner) {
            return res.status(409).json({ message: 'This bike is not available for booking.' });
        }

        // 3. SECURE PRICE CALCULATION
        const basePrice = bike.pricing[pricingType];
        const calculatedTotalPrice = basePrice * duration;
        const price = await passengerPrice(req.user._id, calculatedTotalPrice);

        // 4. Create the booking
        const booking = await Booking.create({
            user: req.user._id,
            bike: bikeId,
            pricingType,
            duration,
            ...price,
            licenseNumber,
            phoneNumber,
            licenseImage: req.files.licenseImage[0].path,
            aadhaarImage: req.files.aadhaarImage[0].path,
            // Store snapshots for the agreement
            bikeTitle: bike.title,
            bikeModel: bike.model,
            bikeNumber: bike.bikeNumber,
            bikeLocation: bike.location,
            ownerName: bike.owner.fullname,
            ownerPhone: bike.owner.phone,
            ownerAddress: bike.owner.address || 'N/A',
            status: 'pending'
        });

        // Add owner info to response for WhatsApp redirection
        const bookingResponse = booking.toObject();
        bookingResponse.bikeOwner = bike.owner;
        bookingResponse.bikeTitle = bike.title;

        res.status(201).json(bookingResponse);
        getAdminEmails(User)
            .then(adminEmails => adminEmails.length && notifyAdminNewBooking({ adminEmails, booking, user: req.user, bike }))
            .catch(err => console.error('Admin booking notification error:', err.message));
    } catch (error) {
        console.error('Booking Error:', error);
        res.status(500).json({ message: error.message || 'Server Error' });
    }
};

// @desc    Get logged in user bookings
// @route   GET /api/bookings/my-bookings
// @access  Private
exports.getUserBookings = async (req, res) => {
    try {
        const bookings = await Booking.find({ user: req.user._id }).sort({ createdAt: -1 }).populate('bike');
        res.json(bookings);
    } catch (error) {
        console.error('Fetch Bookings Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};
// @desc    Get single booking details
// @route   GET /api/bookings/:id
// @access  Private
exports.getBookingById = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id)
            .populate('user', 'fullname email phone address')
            .populate({
                path: 'bike',
                populate: {
                    path: 'owner',
                    select: 'fullname email phone address'
                }
            });

        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        // Security check: Only the user who booked, the bike owner, or an admin can see the details
        if (booking.user?._id.toString() !== req.user._id.toString() && 
            booking.bike?.owner?._id.toString() !== req.user._id.toString() &&
            req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Forbidden: you do not have access to this booking agreement.' });
        }

        res.json(booking);
    } catch (error) {
        console.error('Fetch Booking Details Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};
