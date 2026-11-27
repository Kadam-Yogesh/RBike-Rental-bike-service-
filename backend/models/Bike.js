const mongoose = require('mongoose');

const bikeSchema = new mongoose.Schema({
    details: {
        brand: { type: String, maxlength: 100 },
        year: { type: Number, min: 1900, max: 2100 },
        odometer: { type: Number, min: 0 },
        description: { type: String, maxlength: 2000 },
        fuel: { type: String, enum: ['Petrol', 'Electric'] },
        transmission: { type: String, enum: ['Automatic', 'Manual'] }
    },
    rentalPolicy: {
        deposit: { type: Number, min: 0 },
        kilometres: { type: Number, min: 0 },
        extraKm: { type: Number, min: 0 },
        lateCharge: { type: Number, min: 0 }
    },
    pickup: {
        city: { type: String, maxlength: 100 },
        hours: { type: String, maxlength: 100 }
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        required: true,
        enum: ['Electric', 'Mountain', 'City', 'Road']
    },
    pricing: {
        hourly: { type: Number, required: true },
        daily: { type: Number, required: true },
        weekly: { type: Number, required: true },
        monthly: { type: Number, required: true }
    },
    imageUrl: {
        type: String,
        required: true
    },
    specs: {
        feature1: String,
        feature2: String
    },
    isAvailable: {
        type: Boolean,
        default: true
    },
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    bikeNumber: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    model: {
        type: String,
        required: true,
        trim: true
    },
    location: {
        type: String,
        required: [true, 'Pickup location is required'],
        trim: true
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Bike', bikeSchema);
