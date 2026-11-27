const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('../models/User');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

async function createAdmin() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to DB');

        const existing = await User.findOne({ email: 'admin@rbike.com' });
        if (existing) {
            console.log('Admin already exists!');
            process.exit(0);
        }

        await User.create({
            fullname: 'RBike Test Admin',
            email: 'admin@rbike.com',
            phone: '9876543210',
            password: 'password123',
            role: 'admin'
        });

        console.log('Created test admin successfully: admin@rbike.com / password123');
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

createAdmin();
