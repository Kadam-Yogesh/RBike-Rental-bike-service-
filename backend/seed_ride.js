const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Ride = require('./models/Ride');
const User = require('./models/User');

dotenv.config();

async function seed() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const user = await User.findOne();
        if (!user) {
            console.log('No user found to be driver');
            process.exit(0);
        }

        const ride = await Ride.create({
            driver: user._id,
            bikeDetails: { model: 'Test Bike', number: 'TEST 123' },
            from: 'Test Start',
            to: 'Test End',
            date: new Date(),
            time: '10:00',
            seats: 2,
            pricePerSeat: 100,
            adminStatus: 'approved',
            status: 'active'
        });
        console.log('Seed ride created:', ride._id);
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

seed();
