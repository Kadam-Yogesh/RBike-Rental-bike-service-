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
        const { bikeId, pricingType, duration, licenseNumber, phoneNumber, startDate, endDate } = req.body;
        
        // 1. Validation
        if (!['hourly', 'daily', 'weekly', 'monthly'].includes(pricingType)) {
            return res.status(400).json({ message: 'Invalid pricing type' });
        }

        let parsedStart = null;
        let parsedEnd = null;
        let effectiveDuration = Number(duration);

        if (startDate || endDate) {
            parsedStart = new Date(startDate);
            parsedEnd = new Date(endDate);
            if (isNaN(parsedStart.getTime()) || isNaN(parsedEnd.getTime())) {
                return res.status(400).json({ message: 'Invalid pickup or return date/time.' });
            }
            if (parsedStart.getTime() < Date.now() - 5 * 60 * 1000) {
                return res.status(400).json({ message: 'Pickup date and time cannot be in the past.' });
            }
            if (parsedEnd <= parsedStart) {
                return res.status(400).json({ message: 'Return date and time must be after pickup.' });
            }
            const diffMs = parsedEnd.getTime() - parsedStart.getTime();
            if (pricingType === 'hourly') effectiveDuration = Math.max(1, Math.ceil(diffMs / 3600000));
            else if (pricingType === 'daily') effectiveDuration = Math.max(1, Math.ceil(diffMs / 86400000));
            else if (pricingType === 'weekly') effectiveDuration = Math.max(1, Math.ceil(diffMs / (7 * 86400000)));
            else if (pricingType === 'monthly') effectiveDuration = Math.max(1, Math.round(diffMs / (30 * 86400000)) || 1);
        }

        if (!Number.isSafeInteger(effectiveDuration) || effectiveDuration < 1 || effectiveDuration > 365) {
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

        // Prevent overlapping bookings
        if (parsedStart && parsedEnd) {
            const overlapping = await Booking.findOne({
                bike: bikeId,
                status: { $in: ['pending', 'approved'] },
                startDate: { $lt: parsedEnd },
                endDate: { $gt: parsedStart }
            });
            if (overlapping) {
                return res.status(409).json({ message: 'This bike is already booked for the selected date and time.' });
            }
        }

        // 3. SECURE PRICE CALCULATION
        const basePrice = bike.pricing[pricingType];
        const calculatedTotalPrice = basePrice * effectiveDuration;
        const price = await passengerPrice(req.user._id, calculatedTotalPrice);

        // Save booking documents to MongoDB GridFS for persistent access across deploys
        const mongoose = require('mongoose');
        const fs = require('node:fs');
        const path = require('node:path');
        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'bookingDocs' });
        for (const file of [req.files.licenseImage[0], req.files.aadhaarImage[0]]) {
            const filename = path.basename(file.path);
            await new Promise((resolve, reject) => {
                const uploadStream = bucket.openUploadStream(filename, { contentType: file.mimetype || 'image/jpeg' });
                uploadStream.on('finish', resolve);
                uploadStream.on('error', reject);
                fs.createReadStream(file.path).pipe(uploadStream);
            });
        }

        // 4. Create the booking
        const booking = await Booking.create({
            user: req.user._id,
            bike: bikeId,
            pricingType,
            duration: effectiveDuration,
            ...(parsedStart && parsedEnd ? { startDate: parsedStart, endDate: parsedEnd } : {}),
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

exports.reuploadBookingDocuments = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }
        if (String(booking.userId) !== String(req.user._id)) {
            return res.status(403).json({ message: 'Not authorized to update documents for this booking.' });
        }
        const licenseFile = req.files?.licenseImage?.[0];
        const aadhaarFile = req.files?.aadhaarImage?.[0];
        if (!licenseFile && !aadhaarFile) {
            return res.status(400).json({ message: 'Please upload at least one document image.' });
        }
        if (!booking.documentVerification) {
            booking.documentVerification = {
                licenseStatus: 'pending',
                aadhaarStatus: 'pending',
                licenseRejectionReason: '',
                aadhaarRejectionReason: ''
            };
        }
        if (licenseFile) {
            booking.licenseImage = licenseFile.path.replace(/\\/g, '/');
            booking.documentVerification.licenseStatus = 'pending';
            booking.documentVerification.licenseRejectionReason = '';
        }
        if (aadhaarFile) {
            booking.aadhaarImage = aadhaarFile.path.replace(/\\/g, '/');
            booking.documentVerification.aadhaarStatus = 'pending';
            booking.documentVerification.aadhaarRejectionReason = '';
        }
        await booking.save();
        res.json({ success: true, message: 'Documents re-uploaded and sent for verification.', booking });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
