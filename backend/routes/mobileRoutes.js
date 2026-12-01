const express = require('express');
const fs = require('node:fs/promises');
const User = require('../models/User');
const Bike = require('../models/Bike');
const Booking = require('../models/Booking');
const AuditLog = require('../models/AuditLog');
const { protect, authorize, admin } = require('../middleware/authMiddleware');
const { documentPath, imageMime } = require('../services/documentValidation');
const router = express.Router();
router.use(protect);
router.get('/me', (req, res) => {
    const { _id, fullname, email, phone, address, role, ownerStatus, accountType } = req.user;
    const portal = role === 'admin' ? 'admin' : accountType === 'owner' || ['approved', 'pending'].includes(ownerStatus) ? 'partner' : 'rider';
    res.json({ _id, fullname, email, phone, address, role, accountType: accountType || 'user', ownerStatus: ownerStatus || 'none', portal });
});
router.post('/owner/application', authorize('rider', 'partner'), async (req, res) => {
    const { businessName, city, experience = '' } = req.body;
    if (typeof businessName !== 'string' || businessName.trim().length < 2 || businessName.length > 100 || typeof city !== 'string' || city.trim().length < 2 || city.length > 100 || typeof experience !== 'string' || experience.length > 1000) return res.status(400).json({ message: 'Enter a business name, city and a short experience description.' });
    if (['pending', 'approved'].includes(req.user.ownerStatus)) return res.status(409).json({ message: 'You already have an active owner application or approved owner access.' });
    const user = await User.findOneAndUpdate({ _id: req.user._id, ownerStatus: { $nin: ['pending', 'approved'] } }, { $set: { accountType: 'owner', ownerStatus: 'pending', ownerApplication: { businessName: businessName.trim(), city: city.trim(), experience: experience.trim(), appliedAt: new Date() } } }, { new: true, runValidators: true });
    if (!user) return res.status(409).json({ message: 'Application already submitted.' });
    res.status(201).json({ message: 'Owner application submitted for administrator review.', ownerStatus: 'pending' });
});
router.get('/owner/overview', authorize('partner', 'admin'), async (req, res) => {
    if (req.user.ownerStatus !== 'approved' && req.user.role !== 'admin') return res.status(403).json({ message: 'Administrator-approved owner access is required.' });
    const bikes = await Bike.find({ owner: req.user._id }).sort({ createdAt: -1 });
    const bookings = await Booking.find({ bike: { $in: bikes.map(bike => bike._id) } }).select('-licenseImage -aadhaarImage -licenseNumber').populate('bike').sort({ bookingDate: -1 });
    res.json({ bikes, bookings, approvedBikes: bikes.filter(b => b.status === 'approved').length, pendingBikes: bikes.filter(b => b.status === 'pending').length, grossRevenue: bookings.filter(b => ['approved', 'completed'].includes(b.status)).reduce((sum, b) => sum + b.totalPrice, 0) });
});
router.get('/admin/owner-applications', admin, async (req, res) => {
    res.json(await User.find({ ownerStatus: 'pending' }).select('fullname email ownerStatus ownerApplication').sort({ 'ownerApplication.appliedAt': 1 }));
});
router.put('/admin/owner-applications/:id', admin, async (req, res) => {
    const { decision, reason = '' } = req.body;
    if (!['approved', 'rejected'].includes(decision) || typeof reason !== 'string' || reason.length > 1000 || (decision === 'rejected' && !reason.trim())) return res.status(400).json({ message: 'Choose approved or rejected and provide a reason for rejection.' });
    // Listing approval never enables paid captain services.
    const log = await AuditLog.create({ actor: req.user._id, subject: req.params.id, action: `owner_${decision}_requested`, reason: reason.trim() });
    const user = await User.findOneAndUpdate({ _id: req.params.id, ownerStatus: 'pending' }, { $set: { ownerStatus: decision, 'ownerApplication.reason': reason.trim(), 'ownerApplication.reviewedAt': new Date() } }, { new: true, runValidators: true });
    if (!user) return res.status(409).json({ message: 'Application not found or already reviewed.' });
    res.json({ message: `Owner application ${decision}.`, ownerStatus: user.ownerStatus, auditId: log._id });
});
router.get('/bookings/:id/documents/:type', async (req, res) => {
    if (!['license', 'identity'].includes(req.params.type)) return res.status(400).json({ message: 'Unknown document type.' });
    const booking = await Booking.findById(req.params.id).populate('bike', 'owner');
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (req.user.role !== 'admin' && booking.user.toString() !== req.user._id.toString() && booking.bike?.owner.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Document access denied.' });
    const file = documentPath(req.params.type === 'license' ? booking.licenseImage : booking.aadhaarImage);
    if (!file) return res.status(404).json({ message: 'Document not found.' });
    try {
        const buffer = await fs.readFile(file); const mime = imageMime(buffer);
        if (!mime) return res.status(415).json({ message: 'Unsupported document image.' });
        res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
        res.json({ mime, base64: buffer.toString('base64') });
    } catch { res.status(404).json({ message: 'Document is no longer available.' }); }
});
module.exports = router;
