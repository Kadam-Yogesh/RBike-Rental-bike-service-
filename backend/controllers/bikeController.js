const Bike = require('../models/Bike');
const User = require('../models/User');
const { notifyAdminBikeApproval } = require('../services/emailService');

async function sendAdminBikeNotification(bike, owner, isUpdate = false) {
    try {
        const admins = await User.find({ role: 'admin' }).select('email').lean();
        const emails = [...new Set([
            ...admins.map(a => a.email).filter(Boolean),
            process.env.ADMIN_EMAIL
        ].filter(Boolean))];
        if (emails.length) {
            await notifyAdminBikeApproval({ adminEmails: emails, bike, owner, isUpdate });
        }
    } catch (err) {
        console.error('Admin bike notification email error:', err.message);
    }
}

function normalizeBikeImageUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return '';
    let value = rawUrl.trim().replace(/\\/g, '/');
    if (!value) return '';
    value = value.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/(?:bike-photos|uploads\/bikes)\/.+)$/i, '$1');
    if (/^\/?uploads\/bikes\/([^/?#]+)$/i.test(value)) {
        return `/bike-photos/${value.replace(/^\/?uploads\/bikes\//i, '')}`;
    }
    if (/^bike-photos\/([^/?#]+)$/i.test(value)) {
        return `/${value}`;
    }
    return value;
}

function serializeBike(bike) {
    const plain = typeof bike?.toObject === 'function' ? bike.toObject() : { ...bike };
    plain.imageUrl = normalizeBikeImageUrl(plain.imageUrl);
    return plain;
}

// @desc    Get all available and approved bikes
// @route   GET /api/bikes
// @access  Public
exports.getBikes = async (req, res) => {
    try {
        const bikes = await Bike.find({ 
            isAvailable: true, 
            status: 'approved' 
        }).sort({ createdAt: -1, _id: -1 }).populate('owner', 'fullname email phone address');
        res.json(bikes.map(serializeBike));
    } catch (error) {
        console.error('Fetch bikes error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Add a new bike for approval
// @route   POST /api/bikes/add
// @access  Private/Rider
exports.addBike = async (req, res) => {
    try {
        const { title, bikeNumber, model, category, location, pricing, imageUrl, specs, details, rentalPolicy, pickup } = req.body;
 
        // Validation
        if (!title || !bikeNumber || !model || !category || !location || !pricing || !imageUrl) {
            return res.status(400).json({ message: 'Please provide all required fields' });
        }
        if (['hourly', 'daily', 'weekly', 'monthly'].some(key => typeof pricing[key] !== 'number' || !Number.isFinite(pricing[key]) || pricing[key] <= 0)) {
            return res.status(400).json({ message: 'Each rental price must be a positive number.' });
        }
        const normalizedImageUrl = normalizeBikeImageUrl(imageUrl);
        if (!normalizedImageUrl || !(/^https:\/\//i.test(normalizedImageUrl) || /^\/bike-photos\/[a-f0-9-]+\.(jpg|png|webp)$/i.test(normalizedImageUrl))) {
            return res.status(400).json({ message: 'Provide an HTTPS bike image URL.' });
        }
 
        // Check for unique bike number
        const existingBike = await Bike.findOne({ bikeNumber });
        if (existingBike) {
            return res.status(400).json({ message: 'Bike Number already exists' });
        }
 
        const bike = await Bike.create({
            title,
            bikeNumber,
            model,
            category,
            location,
            pricing,
            imageUrl: normalizedImageUrl,
            specs: specs || {},
            details,
            rentalPolicy,
            pickup,
            owner: req.user._id,
            status: 'pending'
        });

        res.status(201).json({
            message: 'Bike submitted successfully. Awaiting admin approval.',
            bike
        });
        void sendAdminBikeNotification(bike, req.user, false);
    } catch (error) {
        console.error('Add bike error:', error);
        if (error.name === 'ValidationError') return res.status(400).json({ message: 'Check the bike details, prices and rental policy values.' });
        if (error.code === 11000) return res.status(409).json({ message: 'Bike Number already exists' });
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get single bike details
// @route   GET /api/bikes/:id
// @access  Private
exports.getBikeById = async (req, res) => {
    try {
        const bike = await Bike.findById(req.params.id).populate('owner', 'fullname email phone address');
        
        if (!bike) {
            return res.status(404).json({ message: 'Bike not found' });
        }

        const isOwner = bike.owner._id.toString() === req.user._id.toString();
        const isAdmin = req.user.role === 'admin';
        const isRider = req.user.role !== 'admin' && req.user.accountType !== 'owner';
        if (!isOwner && !isAdmin && !(isRider && bike.status === 'approved' && bike.isAvailable)) {
            return res.status(401).json({ message: 'Not authorized' });
        }

        if (isRider) bike.owner = { _id: bike.owner._id, fullname: bike.owner.fullname };

        res.json(serializeBike(bike));
    } catch (error) {
        console.error('Fetch bike detail error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Update bike details (resubmits for admin approval)
// @route   PUT /api/bikes/:id
// @access  Private/Partner
exports.updateBike = async (req, res) => {
    try {
        const bike = await Bike.findById(req.params.id);
        if (!bike) return res.status(404).json({ message: 'Bike not found' });
        if (String(bike.owner) !== String(req.user._id) && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'You can only edit your own bikes.' });
        }

        const editableFields = ['title', 'bikeNumber', 'model', 'category', 'location', 'pricing', 'imageUrl', 'specs', 'details', 'rentalPolicy', 'pickup'];
        for (const field of editableFields) {
            if (req.body[field] !== undefined) {
                bike[field] = req.body[field];
            }
        }

        // Bike Owner updates require admin approval; Admin updates stay approved
        if (req.user.role !== 'admin') {
            bike.status = 'pending';
        }
        await bike.save();

        if (req.user.role !== 'admin') {
            void sendAdminBikeNotification(bike, req.user, true);
        }

        res.json({
            message: req.user.role === 'admin'
                ? 'Bike updated successfully.'
                : 'Bike updated and submitted for admin approval.',
            bike: serializeBike(bike)
        });
    } catch (error) {
        console.error('Update bike error:', error);
        res.status(500).json({ message: 'Failed to update bike.' });
    }
};

