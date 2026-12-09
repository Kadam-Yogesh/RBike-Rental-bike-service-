const path = require('path');
require('dns').setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config({ path: path.join(__dirname, '.env') });
const mongoose = require('mongoose');
const app = require('./app');
const seedData = require('./seeder');
const { getRazorpaySetupIssue } = require('./services/razorpayClient');
const PORT = process.env.PORT || 5000;
async function start() {
    if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
        console.error('Set MONGO_URI and JWT_SECRET in backend/.env before starting RBiKe.');
        process.exitCode = 1;
        return;
    }
    try {
        await mongoose.connect(process.env.MONGO_URI);
        // Replace the legacy index which treated every membership as a null booking.
        const Payment = require('./models/Payment');
        const indexes = await Payment.collection.indexes().catch(error => {
            if (error.codeName === 'NamespaceNotFound') return [];
            throw error;
        });
        const legacy = indexes.find(index => index.name === 'booking_1_active_1');
        if (legacy) await Payment.collection.dropIndex(legacy.name);
        await Promise.all([Payment.createIndexes(), require('./models/Subscription').createIndexes()]);
        if (process.env.SEED_ADMIN === 'true' || process.env.SEED_DEMO === 'true') await seedData();
        const paymentSetupIssue = getRazorpaySetupIssue();
        if (paymentSetupIssue) console.warn(`[PAYMENTS] Checkout unavailable. ${paymentSetupIssue}`);
        app.listen(PORT, () => console.log(`RBiKe listening on http://localhost:${PORT}`));
    } catch (error) { console.error('Startup failed:', error.message); process.exitCode = 1; }
}
start();
