// backend/routes/authRoutes.js
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Payment = require('../models/Payment');
const PendingRegistration = require('../models/PendingRegistration');
const { initiateSTKPush } = require('../services/mpesaService');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Register + initiate payment (single flow)
router.post('/register-pay', async (req, res) => {
  try {
    const { username, email, password, phone } = req.body;
    console.log('[AUTH REGISTER-PAY] Received:', { username, email, phone, password: '***' });

    if (!username || !email || !password || !phone) {
      return res.status(400).json({ message: 'username, email, password and phone are required' });
    }
    if (!/^2547\d{8}$/.test(phone)) {
      return res.status(400).json({ message: 'Phone must be in format 2547XXXXXXXX' });
    }

    // check if user already exists
    const exists = await User.findOne({
      $or: [
        { email: email.toLowerCase() },
        { username }
      ]
    });
    if (exists) {
      console.log('[AUTH REGISTER-PAY] User already exists:', email);
      return res.status(400).json({ message: 'Email or username already registered' });
    }

    // ✅ CREATE USER IMMEDIATELY (status: pending_payment, hasPaid: false)
    const user = new User({
      username,
      email: email.toLowerCase(),
      password, // will be hashed by pre-save hook
      phone,
      hasPaid: false,
      status: 'pending_payment'
    });
    await user.save();
    console.log('[AUTH REGISTER-PAY] User created:', user.email, user._id);

    // ✅ NOW initiate STK push for KES 10
    try {
      const darajaResp = await initiateSTKPush({
        phone,
        amount: 10,
        accountReference: `user:${user._id}`,
        description: 'Registration fee'
      });

      const checkoutRequestID = darajaResp?.CheckoutRequestID || darajaResp?.checkoutRequestID || null;
      const merchantRequestID = darajaResp?.MerchantRequestID || darajaResp?.merchantRequestID || null;

      // save payment record linked to user
      const payment = await Payment.create({
        user: user._id,
        email: email.toLowerCase(),
        phone,
        amount: 10,
        checkoutRequestID,
        merchantRequestID,
        status: checkoutRequestID ? 'pending' : 'error'
      });

      console.log('[AUTH REGISTER-PAY] Payment initiated:', checkoutRequestID);

      return res.status(201).json({
        message: 'User created. STK push sent. Complete payment to activate account.',
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          status: user.status,
          hasPaid: user.hasPaid
        },
        checkoutRequestID,
        merchantRequestID
      });
    } catch (stkErr) {
      // if STK fails, still allow user to be created (they can retry payment)
      console.error('[AUTH REGISTER-PAY] STK error (user already created):', stkErr.message);
      return res.status(201).json({
        message: 'User created but payment initiation failed. Try again or contact support.',
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          status: user.status,
          hasPaid: user.hasPaid
        },
        error: stkErr.message
      });
    }
  } catch (err) {
    console.error('[AUTH REGISTER-PAY] Error:', err.message || err);
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body; // ✅ expects email
    if (!email || !password) {
      return res.status(400).json({ message: 'email and password required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    // ✅ check if user paid/active before issuing token
    if (user.status !== 'active' || !user.hasPaid) {
      return res.status(403).json({ message: 'Payment required. Complete registration payment to login.' });
    }

    // create JWT token
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    return res.status(200).json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        hasPaid: user.hasPaid,
        status: user.status
      }
    });
  } catch (err) {
    console.error('[AUTH] login error:', err.message);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Retry payment for existing user with pending_payment status
router.post('/retry-payment', async (req, res) => {
  try {
    const { email, phone } = req.body;
    if (!email || !phone) {
      return res.status(400).json({ message: 'Email and phone are required' });
    }
    if (!/^2547\d{8}$/.test(phone)) {
      return res.status(400).json({ message: 'Phone must be in format 2547XXXXXXXX' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: 'User not found. Please register first.' });
    }

    if (user.status === 'active') {
      return res.status(400).json({ message: 'This account is already active.' });
    }

    // Update user's phone number if they provide a new one
    user.phone = phone;
    await user.save();

    // Initiate STK push
    const darajaResp = await initiateSTKPush({
      phone,
      amount: 10,
      accountReference: `user:${user._id}`,
      description: 'Registration fee (retry)'
    });

    const checkoutRequestID = darajaResp?.CheckoutRequestID || null;
    const merchantRequestID = darajaResp?.MerchantRequestID || null;

    // Create a new payment record for this attempt
    await Payment.create({
      user: user._id,
      email: user.email,
      phone,
      amount: 10,
      checkoutRequestID,
      merchantRequestID,
      status: checkoutRequestID ? 'pending' : 'error'
    });

    console.log('[AUTH RETRY-PAY] Payment re-initiated for:', user.email);
    return res.status(200).json({ message: 'STK push sent. Complete payment to activate.' });

  } catch (err) {
    console.error('[AUTH RETRY-PAY] Error:', err.message);
    return res.status(500).json({ message: 'Server error while retrying payment.' });
  }
});

// Mark user as paid (dev/testing)
router.post('/mark-paid', protect, async (req, res) => {
  try {
    const u = await User.findById(req.user._id);
    if (!u) return res.status(404).json({ message: 'User not found' });
    u.hasPaid = true;
    u.status = 'active';
    await u.save();
    return res.json({ message: 'User marked active', user: { id: u._id, email: u.email, status: u.status, hasPaid: u.hasPaid }});
  } catch (err) {
    console.error('mark-paid error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// /me endpoint
router.get('/me', protect, (req, res) => {
  res.json(req.user);
});

// DEV ONLY: mark user paid by email (remove in production)
router.post('/dev/mark-paid-by-email', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'email required' });
    
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(404).json({ message: 'User not found' });
    
    user.hasPaid = true;
    user.status = 'active';
    await user.save();
    
    console.log('[DEV] User marked as paid:', user.email);
    return res.json({ message: 'User marked as paid', user });
  } catch (err) {
    return res.status(500).json({ message: 'Error', error: err.message });
  }
});

module.exports = router;
