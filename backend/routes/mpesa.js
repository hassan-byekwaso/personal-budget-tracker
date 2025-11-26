// backend/routes/mpesa.js

const express = require('express');
const { getIo } = require('../socketManager'); // Import getIo to broadcast events
const PendingRegistration = require('../models/PendingRegistration');
const User = require('../models/User');

const router = express.Router();

router.post('/callback', async (req, res) => {
  // Acknowledge the request immediately to Safaricom
  res.status(200).json({ ResultCode: 0, ResultDesc: 'Callback received successfully.' });

  try {
    const callback = req.body.Body && req.body.Body.stkCallback;
    if (!callback) {
      console.warn('Invalid callback received: No stkCallback object.');
      return;
    }

    const { ResultCode, CheckoutRequestID, ResultDesc, CallbackMetadata } = callback;

    if (ResultCode === 0) {
      // Payment was successful
      const items = CallbackMetadata && CallbackMetadata.Item ? CallbackMetadata.Item : [];
      const amountPaid = items.find((i) => i.Name === 'Amount')?.Value;
      const receipt = items.find((i) => i.Name === 'MpesaReceiptNumber')?.Value;

      if (!receipt || amountPaid < 10) {
        console.warn(`Payment validation failed for ${CheckoutRequestID}. Amount: ${amountPaid}, Receipt: ${receipt}`);
        return; // Do not proceed if amount is insufficient or receipt is missing
      }

      // Find the pending registration
      const pending = await PendingRegistration.findOne({ checkoutRequestID: CheckoutRequestID });
      if (!pending) {
        console.warn(`No pending registration found for successful payment ${CheckoutRequestID}.`);
        // This can happen if the user paid after the 15min TTL expired.
        return;
      }

      // Create the final user
      const newUser = new User({
        email: pending.email,
        password: pending.password, // Password is already hashed
        phone: pending.phone,
        paymentStatus: 'paid',
        mpesaTransactionId: receipt, // Use the official receipt number
      });
      await newUser.save();

      // Remove the temporary record
      await PendingRegistration.deleteOne({ _id: pending._id });

      console.log(`SUCCESS: User ${newUser.email} created after payment. Receipt: ${receipt}`);
      // Emit a WebSocket event to notify the frontend in real-time
      const io = getIo();
      if (io) {
        // We can emit a generic event and let the client check its own ID
        io.emit('payment_success', { checkoutRequestID: CheckoutRequestID });
        console.log(`[Socket.IO] Emitted 'payment_success' for ${CheckoutRequestID}`);
      }
    } else {
      // Payment failed or was cancelled
      console.log(`Payment failed for ${CheckoutRequestID}. Reason: ${ResultDesc}`);
      // The pending registration will be automatically cleaned up by the TTL index.
    }
  } catch (err) {
    console.error('Error handling M-Pesa callback:', err);
  }
});

module.exports = router;