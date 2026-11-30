// Kept for compatibility; bootstrap uses environment credentials only.
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
(async () => {
    if (!process.env.MONGO_URI || process.env.SEED_ADMIN !== 'true') throw Error('Configure MONGO_URI and explicitly set SEED_ADMIN=true.');
    try { await mongoose.connect(process.env.MONGO_URI); await require('../seeder')(); }
    finally { await mongoose.disconnect(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
