const mongoose = require('mongoose');
const schema = new mongoose.Schema({
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    reason: { type: String, maxlength: 1000, default: '' }
}, { timestamps: true });
module.exports = mongoose.model('AuditLog', schema);
