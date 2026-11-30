const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
    booking: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Booking',
        required: function () { return !this.subscription; }
    },
    subscription: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription' },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    orderId: { type: String, unique: true, sparse: true },
    paymentId: { type: String, unique: true, sparse: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR', enum: ['INR'] },
    status: {
        type: String,
        enum: ['creating', 'created', 'authorized', 'captured', 'failed', 'refunded'],
        default: 'creating'
    },
    active: { type: Boolean, default: true },
    failureCode: String
}, { timestamps: true });

paymentSchema.index({ booking:  1, active: 1 }, {
    name: 'booking_active_v2',
    unique: true,
    partialFilterExpression: { active: true, booking: { $type: 'objectId' } }
});
// One lifetime payment order per membership, including after capture. This also
// prevents an in-flight checkout retry from opening a second chargeable order.
paymentSchema.index({ subscription: 1 }, { unique: true, partialFilterExpression: { subscription: { $type: 'objectId' } } });

module.exports = mongoose.model('Payment', paymentSchema);
