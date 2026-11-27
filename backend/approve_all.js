const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Ride = require('./models/Ride');

dotenv.config();

async function approveAll() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const result = await Ride.updateMany({}, { adminStatus: 'approved' });
        console.log(`Updated ${result.modifiedCount} rides to approved.`);
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

approveAll();
