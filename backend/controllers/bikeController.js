const Bike = require('../models/Bike');

// @desc    Get all available and approved bikes
// @route   GET /api/bikes
// @access  Public
exports.getBikes = async (req, res) => {
    try {
        const bikes = await Bike.find({ 
            isAvailable: true, 
            status: 'approved' 
        }).populate('owner', 'fullname email phone address');
        res.json(bikes);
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
        if (typeof imageUrl !== 'string' || !(/^https:\/\//i.test(imageUrl) || /^\/bike-photos\/[a-f0-9-]+\.(jpg|png|webp)$/.test(imageUrl))) {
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
            imageUrl,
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

        res.json(bike);
    } catch (error) {
        console.error('Fetch bike detail error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

