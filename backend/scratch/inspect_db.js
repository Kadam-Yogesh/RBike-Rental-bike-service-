const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('../models/User');
const Bike = require('../models/Bike');
const Booking = require('../models/Booking');
const Ride = require('../models/Ride');

const path = require('path');
dotenv.config({ path: path.join(__dirname, '../.env') });

async function inspect() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to DB');

        const usersCount = await User.countDocuments();
        const bikesCount = await Bike.countDocuments();
        const bookingsCount = await Booking.countDocuments();
        const ridesCount = await Ride.countDocuments();

        console.log('Users count:', usersCount);
        console.log('Bikes count:', bikesCount);
        console.log('Bookings count:', bookingsCount);
        console.log('Rides count:', ridesCount);

        const users = await User.find({}, 'fullname email role');
        console.log('All Users:', users);

        const bookings = await Booking.find({}, 'user bike status');
        console.log('All Bookings:', bookings);

        const bikes = await Bike.find({}, 'title status owner');
        console.log('All Bikes:', bikes);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

inspect();
