const mongoose = require('mongoose');
module.exports = mongoose.model('SubscriptionPlan', new mongoose.Schema({
    _id: String,
    name: { type: String, required: true, maxlength: 80 },
    audience: { type: String, enum: ['rider', 'owner', 'passenger'], required: true },
    period: { type: String, enum: ['monthly', 'yearly'], required: true },
    price: { type: Number, required: true, min: 1 },
    rideLimit: { type: Number, default: 0, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 50 },
    enabled: { type: Boolean, default: true }
}, { timestamps: true }));
