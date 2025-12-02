// backend/routes/mpesaRoutes.js
const express = require('express');
const Payment = require('../models/Payment');
const User = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration');

const router = express.Router();

// M-Pesa callback
router.post('/callback', async (req, res) => {
  try {
    console.log('[MPESA CALLBACK] Received:', JSON.stringify(req.body, null, 2));
    res.status(200).send('OK'); // respond immediately

    // parse Daraja callback
    const body = req.body;
    const callback = body.Body?.stkCallback || body.Body || body;
    const checkoutRequestID = callback.CheckoutRequestID || callback.checkoutRequestID;
    const resultCode = callback.ResultCode ?? callback.StkCallback?.ResultCode;

    if (!checkoutRequestID) {
      console.warn('[MPESA CALLBACK] Missing CheckoutRequestID');
      return;
    }

    const payment = await Payment.findOne({ checkoutRequestID });
    if (!payment) {
      console.warn('[MPESA CALLBACK] Payment record not found for', checkoutRequestID);
      return;
    }

    if (Number(resultCode) === 0) {
      const metadata = callback.CallbackMetadata?.Item || [];
      const mpesaReceiptNumber = metadata.find(item => item.Name === 'MpesaReceiptNumber')?.Value;

      // ✅ PAYMENT SUCCESS: mark payment as success AND user as active + paid
      payment.status = 'success';
      payment.mpesaReceipt = mpesaReceiptNumber; // Store the receipt on the payment record
      await payment.save();

      // find user by payment.user or payment.email
      let user = null;
      if (payment.user) {
        user = await User.findById(payment.user);
      } else if (payment.email) {
        user = await User.findOne({ email: payment.email });
      }

      if (user) {
        user.hasPaid = true;
        user.status = 'active';
        await user.save();
        console.log('[MPESA CALLBACK] User activated:', user.email);
      } else {
        console.warn('[MPESA CALLBACK] User not found for payment:', payment._id);
      }

      console.log('[MPESA CALLBACK] Payment success for', checkoutRequestID);
    } else {
      // payment failed
      payment.status = 'failed';
      payment.resultCode = resultCode;
      await payment.save();
      console.log('[MPESA CALLBACK] Payment failed for', checkoutRequestID, 'code:', resultCode);
    }
  } catch (err) {
    console.error('[MPESA CALLBACK] Error:', err.message || err);
  }
});

module.exports = router;
