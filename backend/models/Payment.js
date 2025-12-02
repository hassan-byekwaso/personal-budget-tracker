const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  email: { type: String },
  phone: { type: String },
  amount: { type: Number },
  checkoutRequestID: { type: String, index: true },
  merchantRequestID: { type: String },
  mpesaReceipt: { type: String },
  status: { type: String, enum: ['pending','success','failed'], default: 'pending' },
  resultCode: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);