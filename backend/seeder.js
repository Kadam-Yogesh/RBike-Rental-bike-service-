const mongoose = require('mongoose');
const Bike = require('./models/Bike');
const Booking = require('./models/Booking');
const User = require('./models/User');
const Ride = require('./models/Ride');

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

        // Optional showcase data for local development and product demos.
        // This is deliberately opt-in and idempotent: it never clears real data.
        if (process.env.SEED_DEMO === 'true') {
            const getOrCreateUser = async (email, data) => {
                const existing = await User.findOne({ email });
                return existing || User.create(data);
            };
            const demoOwner = await getOrCreateUser('partner@rbike.demo', { fullname: 'Aarav Kulkarni', email: 'partner@rbike.demo', phone: '9000000001', password: 'RbikeDemo#2026', accountType: 'owner', ownerStatus: 'approved', address: 'Alandi, Pune', termsAccepted: true });
            const demoUser = await getOrCreateUser('rider@rbike.demo', { fullname: 'Meera Shah', email: 'rider@rbike.demo', phone: '9000000002', password: 'RbikeDemo#2026', accountType: 'user', address: 'Viman Nagar, Pune', termsAccepted: true });

            const bikeFixtures = [
                { title: 'Honda Activa 6G', model: 'Activa 6G', category: 'City', bikeNumber: 'MH12RB1001', imageUrl: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=80', location: 'Alandi, Pune', brand: 'Honda', fuel: 'Petrol', transmission: 'Automatic', hourly: 79, daily: 299, weekly: 1499, monthly: 4499, feature1: '110cc · Automatic', feature2: 'Helmet included' },
                { title: 'Royal Enfield Hunter 350', model: 'Hunter 350', category: 'Road', bikeNumber: 'MH12RB1002', imageUrl: 'https://images.unsplash.com/photo-1558980394-0c7f0b70c0d4?auto=format&fit=crop&w=900&q=80', location: 'Kalyani Nagar, Pune', brand: 'Royal Enfield', fuel: 'Petrol', transmission: 'Manual', hourly: 149, daily: 599, weekly: 2999, monthly: 8999, feature1: '349cc · Manual', feature2: 'Verified partner' },
                { title: 'Ather 450X', model: '450X Gen 3', category: 'Electric', bikeNumber: 'MH12RB1003', imageUrl: 'https://images.unsplash.com/photo-1558980664-10ea6c9d6a16?auto=format&fit=crop&w=900&q=80', location: 'Viman Nagar, Pune', brand: 'Ather', fuel: 'Electric', transmission: 'Automatic', hourly: 99, daily: 399, weekly: 1999, monthly: 5999, feature1: 'Electric · Automatic', feature2: 'Fast charging' }
            ];
            const bikes = [];
            for (const fixture of bikeFixtures) {
                const bike = await Bike.findOneAndUpdate(
                    { bikeNumber: fixture.bikeNumber },
                    { $setOnInsert: { title: fixture.title, model: fixture.model, category: fixture.category, bikeNumber: fixture.bikeNumber, imageUrl: fixture.imageUrl, location: fixture.location, owner: demoOwner._id, status: 'approved', isAvailable: true, details: { brand: fixture.brand, year: 2024, odometer: 4200, fuel: fixture.fuel, transmission: fixture.transmission, description: 'Showcase vehicle maintained by an RBike verified partner.' }, pricing: { hourly: fixture.hourly, daily: fixture.daily, weekly: fixture.weekly, monthly: fixture.monthly }, specs: { feature1: fixture.feature1, feature2: fixture.feature2 }, rentalPolicy: { deposit: 1000, kilometres: 100, extraKm: 8 }, pickup: { city: 'Pune', hours: '06:00 - 22:00' } } },
                    { upsert: true, new: true }
                );
                bikes.push(bike);
            }

            const demoBooking = await Booking.findOneAndUpdate(
                { bike: bikes[0]._id, user: demoUser._id },
                { $setOnInsert: { bike: bikes[0]._id, user: demoUser._id, status: 'approved', paymentStatus: 'paid', pricingType: 'daily', duration: 2, subtotal: 598, totalPrice: 598, licenseNumber: 'DL-DEMO-2026', licenseImage: 'demo://private/license', aadhaarImage: 'demo://private/id', phoneNumber: demoUser.phone, bikeTitle: bikes[0].title, bikeModel: bikes[0].model, bikeNumber: bikes[0].bikeNumber, bikeLocation: bikes[0].location, ownerName: demoOwner.fullname, bookingDate: new Date() } },
                { upsert: true, new: true }
            );
            await Ride.findOneAndUpdate(
                { from: 'Alandi', to: 'Hadapsar', driver: demoOwner._id },
                { $setOnInsert: { driver: demoOwner._id, bike: bikes[1]._id, booking: demoBooking._id, bikeDetails: { model: bikes[1].model, number: bikes[1].bikeNumber }, from: 'Alandi', to: 'Hadapsar', date: new Date(Date.now() + 86400000), time: '08:30', seatsTotal: 1, seatsAvailable: 1, pricePerSeat: 89, adminStatus: 'approved', status: 'open', route: { distanceMeters: 24000, durationSeconds: 3600 } } },
                { upsert: true }
            );
            console.log('[SEEDER] Demo rider, partner, bikes, booking and shared ride are ready.');
        }

        // 3. NO DUMMY REVENUE: We do not create dummy bookings. 
        // Revenue will only be calculated from real bookings that you approve in the dashboard.

        console.log('[SEEDER] Database is ready for your real-world data.');
    } catch (error) {
        console.error('[SEEDER] Error during initialization:', error);
    }
};

module.exports = seedData;
