const jwt = require('jsonwebtoken');
const User = require('../models/User');

const getPortal = user => user.role === 'admin'
    ? 'admin'
    : user.accountType === 'owner' || ['approved', 'pending'].includes(user.ownerStatus)
        ? 'partner'
        : 'rider';

const protect = async (req, res, next) => {
    let token;

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        try {
            // Get token from header
            token = req.headers.authorization.split(' ')[1];

            // Verify token
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Get user from the token (exclude password)
            req.user = await User.findById(decoded.id).select('-password');
            if (!req.user) return res.status(401).json({ message: 'Account no longer exists' });
            next();
        } catch (error) {
            console.error('Auth middleware error:', error);
            res.status(401).json({ message: 'Not authorized, token failed' });
        }
    }

    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }
};

const optionalProtect = async (req, res, next) => {
    const authorization = req.headers.authorization;
    if (!authorization || !authorization.startsWith('Bearer ')) return next();

    let decoded;
    try {
        const token = authorization.split(' ')[1];
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        return res.status(401).json({ message: 'Not authorized, token failed' });
    }

    try {
        req.user = await User.findById(decoded.id).select('-password');
        if (!req.user) return res.status(401).json({ message: 'Account no longer exists' });
        return next();
    } catch (error) {
        return next(error);
    }
};

const admin = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ message: 'Not authorized as an admin' });
    }
};

const authorize = (...allowedRoles) => (req, res, next) => {
    if (req.user && allowedRoles.includes(getPortal(req.user))) return next();
    return res.status(403).json({ message: 'You do not have permission to access this resource.' });
};

const approvedOwner = (req, res, next) => {
    if (req.user && (req.user.role === 'admin' || req.user.ownerStatus === 'approved')) {
        next();
    } else {
        res.status(403).json({ message: 'Administrator-approved owner access is required.' });
    }
};

module.exports = { protect, optionalProtect, authenticate: protect, authorize, getPortal, admin, approvedOwner };
