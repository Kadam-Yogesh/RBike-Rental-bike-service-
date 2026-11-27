const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const mongoose = require('mongoose');
const app = require('./app');
const seedData = require('./seeder');
const PORT = process.env.PORT || 5000;
async function start() {
    if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
        console.error('Set MONGO_URI and JWT_SECRET in backend/.env before starting RBiKe.');
        process.exitCode = 1;
        return;
    }
    try {
        await mongoose.connect(process.env.MONGO_URI);
        if (process.env.SEED_ADMIN === 'true') await seedData();
        app.listen(PORT, () => console.log(`RBiKe listening on http://localhost:${PORT}`));
    } catch (error) { console.error('Startup failed:', error.message); process.exitCode = 1; }
}
start();
