// backend/models/PendingRegistration.js

const mongoose = require('mongoose');

const pendingRegistrationSchema = new mongoose.Schema({
  email: { type: String, required: true, index: true, lowercase: true },
  password: { type: String, required: true }, // Hashed password
  phone: { type: String, required: true },
  checkoutRequestID: { type: String, required: true, unique: true, index: true },
  // This TTL index automatically deletes the document after 15 minutes
  createdAt: {
    type: Date,
    default: Date.now,
    expires: '15m', // 15 minutes
  },
});

module.exports = mongoose.model('PendingRegistration', pendingRegistrationSchema);