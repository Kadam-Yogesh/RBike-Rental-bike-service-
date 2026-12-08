const mongoose = require('mongoose');
const schema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    planId: { type: String, required: true },
    name: String,
    audience: { type: String, enum: ['rider', 'owner', 'passenger'], required: true },
    period: { type: String, enum: ['monthly', 'yearly'], required: true },
    price: Number,
    rideLimit: { type: Number, default: 0 },
    ridesUsed: { type: Number, default: 0 },
    discountPercent: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'active', 'refunded'], default: 'pending' },
    open: { type: Boolean, default: true },
    startsAt: Date,
    expiresAt: Date
}, { timestamps: true });
schema.index({ user: 1, audience: 1 }, { unique: true, partialFilterExpression: { open: true } });
module.exports = mongoose.model('Subscription', schema);
