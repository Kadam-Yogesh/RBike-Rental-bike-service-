const express = require('express');
const User = require('../models/User');
const Bike = require('../models/Bike');
const Booking = require('../models/Booking');
const { protect, authorize, approvedOwner } = require('../middleware/authMiddleware');
const { getAdminEmails, notifyAdminBikeAvailabilityPaused } = require('../services/emailService');
const router = express.Router();
router.use(protect);
router.patch('/profile', async (req, res) => {
    const { fullname, phone, address } = req.body;
    if (typeof fullname !== 'string' || fullname.trim().length < 2 || fullname.length > 100 || typeof phone !== 'string' || !/^\+?\d{10,15}$/.test(phone.trim()) || typeof address !== 'string' || address.length > 500) return res.status(400).json({ message: 'Enter a name, valid phone and address (up to 500 characters).' });
    if (await User.exists({ _id: { $ne: req.user._id }, phone: phone.trim() })) return res.status(409).json({ message: 'This phone number belongs to another account.' });
    const user = await User.findByIdAndUpdate(req.user._id, { $set: { fullname: fullname.trim(), phone: phone.trim(), address: address.trim() } }, { returnDocument: 'after', runValidators: true }).select('-password');
    res.json(user);
});
router.post('/bookings/:id/cancel', async (req, res) => {
    const booking = await Booking.findOneAndUpdate({ _id: req.params.id, user: req.user._id, status: 'pending', paymentStatus: { $ne: 'paid' } }, { $set: { status: 'cancelled' } }, { returnDocument: 'after' });
    if (!booking) return res.status(409).json({ message: 'Only your own pending, unpaid bookings can be cancelled. Contact the owner for an approved or paid booking.' });
    res.json({ message: 'Booking cancelled.', booking });
});
router.patch('/bookings/:id/status', authorize('partner', 'admin'), async (req, res) => {
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Choose approved or rejected.' });
    const bikeIds = await Bike.find({ owner: req.user._id }).distinct('_id');
    const filter = req.user.role === 'admin' ? { _id: req.params.id, status: 'pending' } : { _id: req.params.id, bike: { $in: bikeIds }, status: 'pending' };
    const booking = await Booking.findOneAndUpdate(filter, { $set: { status } }, { new: true, runValidators: true }).populate('bike', 'title').populate('user', 'fullname phone');
    if (!booking) return res.status(404).json({ message: 'Pending booking not found for your bikes.' });
    res.json({ message: `Booking ${status}.`, booking });
});
router.get('/owner', authorize('partner', 'admin'), async (req, res) => {
    const bikes = await Bike.find({ owner: req.user._id }).sort({ createdAt: -1 });
    const bookings = await Booking.find({ bike: { $in: bikes.map(b => b._id) } }).select('-licenseImage -aadhaarImage -licenseNumber').populate('bike', 'title').populate('user', 'fullname phone').sort({ bookingDate: -1 });
    res.json({ bikes, bookings });
});
router.patch('/bikes/:id/availability', approvedOwner, async (req, res) => {
    if (typeof req.body.isAvailable !== 'boolean') return res.status(400).json({ message: 'Choose an availability status.' });
    const bike = await Bike.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, { $set: { isAvailable: req.body.isAvailable } }, { returnDocument: 'after' });
    if (!bike) return res.status(404).json({ message: 'Your bike listing was not found.' });
    if (req.body.isAvailable === false) {
        getAdminEmails(User)
            .then(adminEmails => adminEmails.length && notifyAdminBikeAvailabilityPaused({ adminEmails, bike, owner: req.user, pausedAt: new Date() }))
            .catch(err => console.error('Admin pause notification error:', err.message));
    }
    res.json(bike);
});
module.exports = router;
