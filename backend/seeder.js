const mongoose = require('mongoose');
const Bike = require('./models/Bike');
const Booking = require('./models/Booking');
const User = require('./models/User');
const Ride = require('./models/Ride');
const Payment = require('./models/Payment');
const PaymentWebhookEvent = require('./models/PaymentWebhookEvent');
const SubscriptionPlan = require('./models/SubscriptionPlan');
const Subscription = require('./models/Subscription');
const JoinRequest = require('./models/JoinRequest');
const AuditLog = require('./models/AuditLog');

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
            const demoOwnerTwo = await getOrCreateUser('partner2@rbike.demo', { fullname: 'Nisha Verma', email: 'partner2@rbike.demo', phone: '9000000003', password: 'RbikeDemo#2026', accountType: 'owner', ownerStatus: 'approved', address: 'Koregaon Park, Pune', termsAccepted: true });
            const demoUser = await getOrCreateUser('rider@rbike.demo', { fullname: 'Meera Shah', email: 'rider@rbike.demo', phone: '9000000002', password: 'RbikeDemo#2026', accountType: 'user', address: 'Viman Nagar, Pune', termsAccepted: true });

            const bikeFixtures = [
                { owner: demoOwner, title: 'Honda Activa 6G', model: 'Activa 6G', category: 'City', bikeNumber: 'MH12RB1001', imageUrl: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=80', location: 'Alandi, Pune', brand: 'Honda', fuel: 'Petrol', transmission: 'Automatic', hourly: 79, daily: 299, weekly: 1499, monthly: 4499, feature1: '110cc · Automatic', feature2: 'Helmet included' },
                { owner: demoOwner, title: 'Royal Enfield Hunter 350', model: 'Hunter 350', category: 'Road', bikeNumber: 'MH12RB1002', imageUrl: 'https://images.unsplash.com/photo-1558980394-0c7f0b70c0d4?auto=format&fit=crop&w=900&q=80', location: 'Kalyani Nagar, Pune', brand: 'Royal Enfield', fuel: 'Petrol', transmission: 'Manual', hourly: 149, daily: 599, weekly: 2999, monthly: 8999, feature1: '349cc · Manual', feature2: 'Verified partner' },
                { owner: demoOwner, title: 'Ather 450X', model: '450X Gen 3', category: 'Electric', bikeNumber: 'MH12RB1003', imageUrl: 'https://images.unsplash.com/photo-1558980664-10ea6c9d6a16?auto=format&fit=crop&w=900&q=80', location: 'Viman Nagar, Pune', brand: 'Ather', fuel: 'Electric', transmission: 'Automatic', hourly: 99, daily: 399, weekly: 1999, monthly: 5999, feature1: 'Electric · Automatic', feature2: 'Fast charging' },
                { owner: demoOwnerTwo, title: 'TVS Ntorq 125', model: 'Ntorq 125 Race', category: 'City', bikeNumber: 'MH12RB1004', imageUrl: 'https://images.unsplash.com/photo-1558980394-0c7f0b70c0d4?auto=format&fit=crop&w=900&q=80', location: 'Koregaon Park, Pune', brand: 'TVS', fuel: 'Petrol', transmission: 'Automatic', hourly: 89, daily: 329, weekly: 1649, monthly: 4999, feature1: '125cc · Automatic', feature2: 'Bluetooth console' },
                { owner: demoOwnerTwo, title: 'KTM Duke 200', model: 'Duke 200', category: 'Road', bikeNumber: 'MH12RB1005', imageUrl: 'https://images.unsplash.com/photo-1558980664-10ea6c9d6a16?auto=format&fit=crop&w=900&q=80', location: 'Baner, Pune', brand: 'KTM', fuel: 'Petrol', transmission: 'Manual', hourly: 169, daily: 649, weekly: 3249, monthly: 9499, feature1: '199cc · Manual', feature2: 'Performance ride' },
                { owner: demoOwnerTwo, title: 'Hero Xpulse 200', model: 'Xpulse 200 4V', category: 'Adventure', bikeNumber: 'MH12RB1006', imageUrl: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=80', location: 'Wakad, Pune', brand: 'Hero', fuel: 'Petrol', transmission: 'Manual', hourly: 139, daily: 549, weekly: 2749, monthly: 7999, feature1: '200cc · Manual', feature2: 'Adventure ready' }
            ];
            const bikes = [];
            for (const fixture of bikeFixtures) {
                const bike = await Bike.findOneAndUpdate(
                    { bikeNumber: fixture.bikeNumber },
                    { $setOnInsert: { title: fixture.title, model: fixture.model, category: fixture.category, bikeNumber: fixture.bikeNumber, imageUrl: fixture.imageUrl, location: fixture.location, owner: fixture.owner._id, status: 'approved', isAvailable: true, details: { brand: fixture.brand, year: 2024, odometer: 4200, fuel: fixture.fuel, transmission: fixture.transmission, description: 'Showcase vehicle maintained by an RBike verified partner.' }, pricing: { hourly: fixture.hourly, daily: fixture.daily, weekly: fixture.weekly, monthly: fixture.monthly }, specs: { feature1: fixture.feature1, feature2: fixture.feature2 }, rentalPolicy: { deposit: 1000, kilometres: 100, extraKm: 8 }, pickup: { city: 'Pune', hours: '06:00 - 22:00' } } },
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
            const planFixtures = [
                { _id: 'basic-monthly', name: 'RBiKe Basic', audience: 'rider', period: 'monthly', price: 1, rideLimit: 0, discountPercent: 0 },
                { _id: 'student-monthly', name: 'RBiKe Student', audience: 'rider', period: 'monthly', price: 149, rideLimit: 10, discountPercent: 10 },
                { _id: 'plus-monthly', name: 'RBiKe Plus', audience: 'rider', period: 'monthly', price: 299, rideLimit: 25, discountPercent: 15 },
                { _id: 'premium-yearly', name: 'RBiKe Premium', audience: 'rider', period: 'yearly', price: 2499, rideLimit: 100, discountPercent: 20 }
            ];
            for (const plan of planFixtures) await SubscriptionPlan.findOneAndUpdate({ _id: plan._id }, { $setOnInsert: { ...plan, enabled: true } }, { upsert: true });
            const activeSubscription = await Subscription.findOneAndUpdate(
                { user: demoUser._id, audience: 'rider' },
                { $setOnInsert: { user: demoUser._id, planId: 'plus-monthly', name: 'RBiKe Plus', audience: 'rider', period: 'monthly', price: 299, rideLimit: 25, ridesUsed: 4, discountPercent: 15, status: 'active', open: true, startsAt: new Date(Date.now() - 7 * 86400000), expiresAt: new Date(Date.now() + 23 * 86400000) } },
                { upsert: true, new: true }
            );
            await Payment.findOneAndUpdate(
                { booking: demoBooking._id },
                { $setOnInsert: { booking: demoBooking._id, user: demoUser._id, orderId: 'order_demo_booking_001', paymentId: 'pay_demo_booking_001', amount: 59800, currency: 'INR', status: 'captured', active: true } },
                { upsert: true }
            );
            await Payment.findOneAndUpdate(
                { subscription: activeSubscription._id },
                { $setOnInsert: { subscription: activeSubscription._id, user: demoUser._id, orderId: 'order_demo_subscription_001', paymentId: 'pay_demo_subscription_001', amount: 29900, currency: 'INR', status: 'captured', active: true } },
                { upsert: true }
            );
            await PaymentWebhookEvent.findOneAndUpdate(
                { eventId: 'evt_demo_payment_captured_001' },
                { $setOnInsert: { eventId: 'evt_demo_payment_captured_001', eventType: 'payment.captured' } },
                { upsert: true }
            );
            const demoRide = await Ride.findOne({ from: 'Alandi', to: 'Hadapsar', driver: demoOwner._id });
            await JoinRequest.findOneAndUpdate(
                { ride: demoRide._id, passenger: demoUser._id },
                { $setOnInsert: { ride: demoRide._id, driver: demoOwner._id, passenger: demoUser._id, seatsRequested: 1, status: 'approved', subtotal: 89, totalPrice: 89, discountAmount: 0, discountPercent: 0, message: 'I can meet at the Alandi bus stop.', paymentStatus: 'paid', driverApprovedAt: new Date(), adminApprovedAt: new Date() } },
                { upsert: true }
            );
            const adminUser = await User.findOne({ role: 'admin' });
            if (adminUser) await AuditLog.findOneAndUpdate(
                { actor: adminUser._id, subject: demoOwner._id, action: 'owner_application_approved' },
                { $setOnInsert: { actor: adminUser._id, subject: demoOwner._id, action: 'owner_application_approved', reason: 'Demo partner verified for showcase data.' } },
                { upsert: true }
            );
            console.log('[SEEDER] Demo data is ready: 1 rider, 2 partners, 6 bikes, bookings, rides, payments, subscriptions and audit logs.');
        }

        // 3. NO DUMMY REVENUE: We do not create dummy bookings. 
        // Revenue will only be calculated from real bookings that you approve in the dashboard.

        console.log('[SEEDER] Database is ready for your real-world data.');
    } catch (error) {
        console.error('[SEEDER] Error during initialization:', error);
    }
};

module.exports = seedData;
