const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    bike: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Bike',
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'completed', 'cancelled'],
        default: 'pending'
    },
    paymentStatus: {
        type: String,
        enum: ['unpaid', 'paid'],
        default: 'unpaid'
    },
    pricingType: {
        type: String,
        enum: ['hourly', 'daily', 'weekly', 'monthly'],
        required: true
    },
    duration: {
        type: Number,
        required: true,
        min: 1
    },
    startDate: {
        type: Date
    },
    endDate: {
        type: Date
    },
    subtotal: Number,
    discountAmount: { type: Number, default: 0 },
    discountPercent: { type: Number, default: 0 },
    subscription: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription' },
    totalPrice: {
        type: Number,
        required: true
    },
    licenseNumber: {
        type: String,
        required: [true, 'License number is required']
    },
    licenseImage: {
        type: String, // Path to the uploaded image
        required: [true, 'License image is required']
    },
    aadhaarImage: {
        type: String, // Path to the uploaded image
        required: [true, 'Aadhaar image is required']
    },
    documentVerification: {
        licenseStatus: {
            type: String,
            enum: ['pending', 'verified', 'rejected'],
            default: 'pending'
        },
        aadhaarStatus: {
            type: String,
            enum: ['pending', 'verified', 'rejected'],
            default: 'pending'
        },
        licenseRejectionReason: {
            type: String,
            default: ''
        },
        aadhaarRejectionReason: {
            type: String,
            default: ''
        },
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        reviewedAt: {
            type: Date
        }
    },
    phoneNumber: {
        type: String,
        required: [true, 'Phone number is required']
    },
    // Snapshots of vehicle and owner details for legal agreement persistence
    bikeTitle: String,
    bikeModel: String,
    bikeNumber: String,
    bikeLocation: String,
    ownerName: String,
    ownerPhone: String,
    ownerAddress: String,
    bookingDate: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Booking', bookingSchema);
