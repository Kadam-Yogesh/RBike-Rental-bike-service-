const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Bike = require('./models/Bike');

dotenv.config();

mongoose.connect(process.env.MONGO_URI)
    .then(async () => {
        console.log('Connected to MongoDB');
        const bikes = await Bike.find({});
        console.log('Total Bikes in DB:', bikes.length);
        console.log('Sample Bike:', JSON.stringify(bikes[0], null, 2));
        
        // Check for bikes missing required fields
        const missing = bikes.filter(b => !b.bikeNumber || !b.model || !b.status);
        console.log('Bikes missing fields:', missing.length);
        
        process.exit(0);
    })
    .catch(err => {
        console.error('Error:', err);
        process.exit(1);
    });
