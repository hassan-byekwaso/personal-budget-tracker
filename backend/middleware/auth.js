const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    if (!token) return res.status(401).json({ message: 'Not authorized, token missing' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const dbUser = await User.findById(decoded.id).select('-password -__v');
    if (!dbUser) return res.status(401).json({ message: 'Not authorized, user not found' });

    req.user = {
      _id: dbUser._id,
      id: dbUser._id.toString(),
      username: dbUser.username,
      email: dbUser.email,
      hasPaid: Boolean(dbUser.hasPaid),
      status: dbUser.status
    };
    next();
  } catch (err) {
    console.error('Protect middleware error:', err);
    return res.status(401).json({ message: 'Not authorized' });
  }
};

module.exports = { protect };
