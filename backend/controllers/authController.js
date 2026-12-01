const User = require('../models/User');
const jwt = require('jsonwebtoken');

// Generate JWT Token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d'
    });
};

const getPortal = user => user.role === 'admin'
    ? 'admin'
    : user.accountType === 'owner' || ['approved', 'pending'].includes(user.ownerStatus)
        ? 'partner'
        : 'rider';

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
    try {
        const { fullname, phone, password, termsAccepted, address, accountType = 'user' } = req.body;
        if (!['user', 'owner'].includes(accountType)) {
            return res.status(400).json({ message: 'Choose to register as a user or bike owner.' });
        }
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        if (typeof fullname !== 'string' || fullname.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof phone !== 'string' || !/^\+?[0-9]{10,15}$/.test(phone.trim()) || typeof password !== 'string' || password.length < 6 || password.length > 128 || (address !== undefined && typeof address !== 'string')) {
            return res.status(400).json({ message: 'Enter a valid name, email, phone number and password (6–128 characters).' });
        }

        // --- BEST PRACTICE: Server-side validation ---
        if (termsAccepted !== true) {
            return res.status(400).json({ message: 'Terms and Conditions must be accepted' });
        }

        // Check if user exists
        const userExists = await User.findOne({ 
            $or: [{ email }, { phone: phone.trim() }]
        });
        
        if (userExists) {
            return res.status(400).json({ message: 'User with this email or phone already exists' });
        }

        // Create user
        const user = await User.create({
            fullname,
            email,
            phone: phone.trim(),
            address: address || '',
            password,
            accountType,
            termsAccepted: true,
            acceptedAt: new Date()
        });

        if (user) {
            res.status(201).json({
                _id: user._id,
                fullname: user.fullname,
                email: user.email,
                role: user.role,
                accountType: user.accountType || 'user',
                ownerStatus: user.ownerStatus || 'none',
                portal: getPortal(user),
                token: generateToken(user._id)
            });
        } else {
            res.status(400).json({ message: 'Invalid user data' });
        }
    } catch (error) {
        console.error('Registration Error:', error);
        if (error.code === 11000) return res.status(409).json({ message: 'An account with these details already exists.' });
        res.status(500).json({ message: error.message });
    }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
    try {
        const { password } = req.body;
        const requestedPortal = req.body.portal === 'user' ? 'rider' : req.body.portal === 'owner' ? 'partner' : req.body.portal;
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
        if ((requestedPortal !== undefined && !['rider', 'partner', 'admin'].includes(requestedPortal)) || typeof password !== 'string') {
            return res.status(400).json({ message: 'Choose a valid portal and enter your password.' });
        }

        // Find user by email or phone
        let query = {};
        if (email) query.email = email;
        else if (phone) query.phone = phone;
        else return res.status(400).json({ message: 'Please provide email or phone' });

        const user = await User.findOne(query);

        if (user && (await user.comparePassword(password))) {
            const accountPortal = getPortal(user);
            if (requestedPortal !== undefined && requestedPortal !== accountPortal) {
                return res.status(403).json({ message: `This account belongs to the ${accountPortal} portal. Please choose that option to sign in.`, portal: accountPortal });
            }
            res.json({
                _id: user._id,
                fullname: user.fullname,
                email: user.email,
                phone: user.phone,
                address: user.address || '',
                role: user.role,
                accountType: user.accountType || 'user',
                ownerStatus: user.ownerStatus || 'none',
                portal: accountPortal,
                token: generateToken(user._id)
            });
        } else {
            res.status(401).json({ message: 'Invalid credentials' });
        }
    } catch (error) {
        console.error('Login Error:', error);
        res.status(500).json({ message: error.message });
    }
};
