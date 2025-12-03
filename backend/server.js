// backend/server.js
const express = require('express');
const http = require('http');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');
const { initSocket } = require('./socketManager');

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB();

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO BEFORE routes
const io = initSocket(server);

// ====== GLOBAL MIDDLEWARE ======
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Attach io to all requests
app.use((req, res, next) => {
  req.io = io;
  next();
});

// ====== DEBUG LOG FOR YOUR LOGIN ISSUE ======
app.use((req, res, next) => {
  if (req.path.includes('/login')) {
    console.log("---- LOGIN REQUEST BODY ----");
    console.log(req.body);
  }
  next();
});

// ====== ROUTES ======
app.get('/', (req, res) => {
  res.send('Backend is running. Use /api/* routes.');
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/transactions', require('./routes/transactionRoutes'));
app.use('/api/mpesa', require('./routes/mpesa'));

// ====== START SERVER ======
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
