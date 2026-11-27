const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

async function migrate() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const db = mongoose.connection.db;
        const ridesCollection = db.collection('rides');

        console.log('Connected to MongoDB Native Driver...');

        // 1. Update all rides to have seatsTotal and seatsAvailable
        // We use $set to force update without Mongoose validation
        const result = await ridesCollection.updateMany(
            {}, 
            [
                {
                    $set: {
                        seatsTotal: { $ifNull: ["$seatsTotal", { $ifNull: ["$seats", 1] }] },
                        seatsAvailable: { $ifNull: ["$seatsAvailable", { $ifNull: ["$seats", 1] }] },
                        status: "open",
                        adminStatus: "approved",
                        passengers: [] // Clear legacy passengers array objects to avoid validation errors
                    }
                }
            ]
        );

        console.log(`Successfully migrated ${result.modifiedCount} rides.`);
        console.log('Legacy data cleared. Seats restored.');
        process.exit(0);
    } catch (err) {
        console.error('Migration Failed:', err);
        process.exit(1);
    }
}

migrate();
