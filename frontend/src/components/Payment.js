// frontend/src/components/Payment.js
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../api';

function Payment() {
  const location = useLocation();
  const navigate = useNavigate();
  
  // Pre-fill email from navigation state, or allow user to enter it
  const [email, setEmail] = useState(location.state?.email || '');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const handlePayment = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (!email || !phone) {
      toast.error('Email and phone number are required.');
      setLoading(false);
      return;
    }

    if (!/^2547\d{8}$/.test(phone)) {
      toast.error('Phone must be in format 2547XXXXXXXX');
      setLoading(false);
      return;
    }

    try {
      // We need a new endpoint to handle re-payment for an existing user
      await api.post('/auth/retry-payment', { email, phone });
      
      toast.success('STK push sent! Check your phone to complete the payment.');
      // Redirect to login page with a message, so they can log in after paying
      navigate('/login', { state: { email, fromPayment: true } });

    } catch (err) {
      const message = err.response?.data?.message || 'Failed to initiate payment. Please try again.';
      toast.error(message);
      setLoading(false);
    }
  };

  return (
    <div className="card p-4 mx-auto mt-5" style={{ maxWidth: 500 }}>
      <h4>Complete Your Registration</h4>
      <p>A one-time payment of KES 10 is required to activate your account.</p>
      <form onSubmit={handlePayment}>
        <div className="mb-3">
          <label htmlFor="email" className="form-label">Email Address</label>
          <input
            id="email"
            type="email"
            className="form-control"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your registration email"
            required
            disabled={!!location.state?.email} // Disable if email is passed from login
          />
        </div>
        <div className="mb-3">
          <label htmlFor="phone" className="form-label">M-Pesa Phone Number</label>
          <input
            id="phone"
            type="tel"
            className="form-control"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="2547XXXXXXXX"
            required
          />
        </div>
        <button type="submit" className="btn btn-primary w-100" disabled={loading}>
          {loading ? 'Processing...' : 'Pay KES 10'}
        </button>
      </form>
    </div>
  );
}

export default Payment;