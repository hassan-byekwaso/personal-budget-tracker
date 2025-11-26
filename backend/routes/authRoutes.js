// backend/routes/authRoutes.js
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Payment = require('../models/Payment');
const PendingRegistration = require('../models/PendingRegistration');
const { initiateSTKPush } = require('../services/mpesaService'); // service file at backend/mpesaService.js
const { protect } = require('../middleware/auth');

const router = express.Router();

// Register -> create user with status 'pending_payment'
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'All fields required' });
    }

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: 'Email already registered' });

    const user = new User({ username, email, password, status: 'pending_payment', hasPaid: false });
    await user.save();

    return res.status(201).json({
      message: 'Registered. Please complete payment to activate account.',
      user: { id: user._id, email: user.email, username: user.username, status: user.status }
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Register + initiate payment (register-pay)
router.post('/register-pay', async (req, res) => {
  try {
    const { username, email, password, phone } = req.body;
    if (!username || !email || !password || !phone) {
      return res.status(400).json({ message: 'username, email, password and phone are required' });
    }
    if (!/^2547\d{8}$/.test(phone)) {
      return res.status(400).json({ message: 'Phone must be in format 2547XXXXXXXX' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser && existingUser.hasPaid) {
      return res.status(409).json({ message: 'An active account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const darajaResp = await initiateSTKPush({
      phone,
      amount: 10,
      accountReference: `reg-${email.toLowerCase()}`,
      description: 'Registration fee'
    });

    const checkoutRequestID = darajaResp?.CheckoutRequestID || null;
    const merchantRequestID = darajaResp?.MerchantRequestID || null;

    if (!checkoutRequestID) {
      return res.status(500).json({ message: 'Failed to initiate M-Pesa transaction.', error: darajaResp });
    }

    await PendingRegistration.findOneAndUpdate(
      { email: email.toLowerCase() },
      { username, email: email.toLowerCase(), password: hashedPassword, phone, checkoutRequestID },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await Payment.create({
      email: email.toLowerCase(),
      phone,
      amount: 10,
      checkoutRequestID,
      merchantRequestID,
      status: 'pending'
    });

    return res.status(200).json({ message: 'STK initiated. Complete payment on phone.', checkoutRequestID });
  } catch (err) {
    console.error('register-pay error:', err?.response?.data || err.message || err);
    return res.status(500).json({ message: 'Failed to initiate payment', error: err?.response?.data || err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'All fields required' });

    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'Invalid credentials' });

    const isMatch = await user.matchPassword(password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

    if (user.status !== 'active') {
      return res.status(403).json({ message: 'Payment required. Complete payment to activate account.' });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    return res.json({
      token,
      user: { id: user._id, username: user.username, email: user.email, hasPaid: user.hasPaid, status: user.status }
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Server error' });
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

module.exports = router;
