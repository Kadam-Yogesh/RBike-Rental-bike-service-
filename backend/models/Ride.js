const mongoose = require('mongoose');

const rideSchema = new mongoose.Schema({
    driver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    bike: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Bike',
        required: true
    },
    booking: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Booking',
        required: true
    },
    bikeDetails: {
        model: { type: String, required: true },
        number: { type: String, required: true }
    },
    route: {
        encodedPolyline: String,
        distanceMeters: Number,
        durationSeconds: Number,
        origin: {
            latitude: Number,
            longitude: Number
        },
        destination: {
            latitude: Number,
            longitude: Number
        }
    },
    from: { type: String, required: true },
    to: { type: String, required: true },
    date: { type: Date, required: true },
    time: { type: String, required: true },
    seatsTotal: { type: Number, required: true, min: 1 },
    seatsAvailable: { type: Number, required: true, min: 0 },
    pricePerSeat: { type: Number, required: true, min: 0 },
    status: {
        type: String,
        enum: ['open', 'full', 'completed', 'cancelled'],
        default: 'open'
    },
    adminStatus: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending'
    },
    passengers: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    totalEarnings: { type: Number, default: 0 }
}, { timestamps: true });

const Ride = mongoose.model('Ride', rideSchema);
module.exports = Ride;
