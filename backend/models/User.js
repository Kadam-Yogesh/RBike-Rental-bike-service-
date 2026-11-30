const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    fullname: {
        type: String,
        required: [true, 'Full name is required'],
        trim: true
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please fill a valid email address']
    },
    phone: {
        type: String,
        required: [true, 'Phone number is required'],
        trim: true
    },
    address: {
        type: String,
        trim: true,
        default: ''
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: 6
    },
    accountType: {
        type: String,
        enum: ['user', 'owner'],
        default: 'user'
    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    ownerStatus: {
        type: String,
        enum: ['none', 'pending', 'approved', 'rejected'],
        default: 'none'
    },
    ownerApplication: { businessName: String, city: String, experience: String, appliedAt: Date, reviewedAt: Date, reason: String },
    createdAt: {
        type: Date,
        default: Date.now
    },
    termsAccepted: {
        type: Boolean,
        default: false
    },
    acceptedAt: {
        type: Date
    }
});

// Hash password before saving
userSchema.pre('save', async function() {
    if (!this.isModified('password')) return;
    
    // Attempting to hash in a pure async paradigm. 
    // Mongoose will automatically catch rejected promises.
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// Method to compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
