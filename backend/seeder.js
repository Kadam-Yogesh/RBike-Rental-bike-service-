const mongoose = require('mongoose');
const Bike = require('./models/Bike');
const Booking = require('./models/Booking');
const User = require('./models/User');

/**
 * Seeder for RBike Platform
 * This version ensures data persistence for your startup project.
 * It only creates a default admin if no users exist.
 */
const seedData = async () => {
    try {
        // 1. ENSURE DATA PERSISTENCE: Never wipe the database automatically.
        // We removed deleteMany() calls to protect your real data.

        // 2. CHECK FOR ADMIN: Ensure at least one admin exists so you can log in.
        const adminExists = await User.findOne({ role: 'admin' });
        
        if (!adminExists) {
            if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || !process.env.ADMIN_PHONE || process.env.ADMIN_PASSWORD.length < 12) {
                throw new Error('Admin bootstrap requires ADMIN_EMAIL, ADMIN_PHONE and ADMIN_PASSWORD (12+ characters).');
            }
            console.log('[SEEDER] No admin found. Creating default admin...');
            await User.create({
                fullname: 'RBike Admin',
                email: process.env.ADMIN_EMAIL,
                phone: process.env.ADMIN_PHONE,
                password: process.env.ADMIN_PASSWORD,
                role: 'admin'
            });
            console.log('[SEEDER] Administrator created.');
        }

        // 3. NO DUMMY REVENUE: We do not create dummy bookings. 
        // Revenue will only be calculated from real bookings that you approve in the dashboard.

        console.log('[SEEDER] Database is ready for your real-world data.');
    } catch (error) {
        console.error('[SEEDER] Error during initialization:', error);
    }
};

module.exports = seedData;
