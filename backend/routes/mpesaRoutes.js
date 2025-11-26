const express = require('express');
const { initiateSTKPush } = require('../services/mpesaService');
const Payment = require('../models/Payment');
const User = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration'); // Import PendingRegistration
const router = express.Router();

router.post('/stk-push', async (req, res) => {
  try {
    const { phone, amount, userId, email } = req.body;
    console.log('[MPESA ROUTE] /stk-push', { phone, amount, userId, email });
    if (!phone || !amount || (!userId && !email)) return res.status(400).json({ message: 'phone, amount and userId or email required' });
    if (!/^2547\d{8}$/.test(phone)) return res.status(400).json({ message: 'phone must be in format 2547XXXXXXXX' });

    const darajaResp = await initiateSTKPush({ phone, amount, accountReference: email || `user:${userId}` });

    const checkoutRequestID = darajaResp?.CheckoutRequestID || darajaResp?.checkoutRequestID || null;
    const merchantRequestID = darajaResp?.MerchantRequestID || darajaResp?.merchantRequestID || null;

    const payment = new Payment({
      user: userId || null,
      email: email || null,
      phone,
      amount,
      checkoutRequestID,
      merchantRequestID,
      status: checkoutRequestID ? 'pending' : 'error',
    });
    await payment.save();

    return res.json({ message: 'STK initiated', checkoutRequestID, merchantRequestID, raw: darajaResp });
  } catch (err) {
    console.error('[MPESA ROUTE] STK push error:', err.response?.data || err.message || err);
    return res.status(500).json({ message: 'Failed to initiate STK push', error: err.response?.data || err.message });
  }
});

// Daraja callback
router.post('/callback', async (req, res) => {
  try {
    console.log('[MPESA CALLBACK] Received callback:', JSON.stringify(req.body, null, 2));
    // respond quickly
    res.status(200).send('OK');

    const body = req.body;
    const callback = body.Body?.stkCallback || body.Body || body;
    const checkoutRequestID = callback.CheckoutRequestID || callback.checkoutRequestID || callback.StkCallback?.CheckoutRequestID;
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
      payment.status = 'success';
      await payment.save();

      // --- START: Logic to finalize registration ---
      const pending = await PendingRegistration.findOne({ checkoutRequestID });
      if (pending) {
        // This was a registration payment
        const newUser = new User({
          username: pending.username,
          email: pending.email,
          password: pending.password, // Already hashed
          phone: pending.phone,
          hasPaid: true,
          status: 'active',
        });
        await newUser.save();
        await PendingRegistration.deleteOne({ _id: pending._id });
        console.log(`[MPESA CALLBACK] User ${newUser.email} created from pending registration.`);
      } else {
        // This was a payment from an already registered user
        // mark user active if mapped
        if (payment.user) {
          const u = await User.findById(payment.user);
          if (u) {
            u.hasPaid = true;
            u.status = 'active';
            await u.save();
          }
        } else if (payment.email) {
          const u = await User.findOne({ email: payment.email });
          if (u) {
            u.hasPaid = true;
            u.status = 'active';
            await u.save();
          }
        }
      }
      console.log('[MPESA CALLBACK] Payment success for', checkoutRequestID);
    } else {
      payment.status = 'failed';
      await payment.save();
      console.log('[MPESA CALLBACK] Payment failed for', checkoutRequestID, 'code:', resultCode);
    }
  } catch (err) {
    console.error('[MPESA CALLBACK] processing error:', err?.message || err);
  }
});

module.exports = router;