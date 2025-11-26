import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { io } from "socket.io-client";
import api from '../api';
import { useAuth } from '../contexts/AuthContext';

export default function Payment() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  // from register or login redirect
  const email = location.state?.email || user?.email || null;
  const initialPhone = location.state?.phone || user?.phone || "";
  const [phone, setPhone] = useState(initialPhone);
  const [amount] = useState(10); // Example amount
  const [loading, setLoading] = useState(location.state?.checkoutRequestID ? true : false);
  const [status, setStatus] = useState("idle"); // idle | processing | success | failed
  const socketRef = useRef(null);

  const handlePayment = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus("processing");

    // If we came from registration, we don't need to re-initiate.
    if (location.state?.checkoutRequestID) {
      toast.info("Waiting for payment confirmation...");
      return;
    }

    if (!phone) {
      toast.error("Please enter your phone number.");
      setLoading(false);
      setStatus("idle");
      return;
    }

    try {
      if (!socketRef.current || !socketRef.current.id) {
        toast.error('Could not establish a connection. Please refresh and try again.');
        setLoading(false);
        setStatus("idle");
        return;
      }

      await api.post("/mpesa/stk-push", {
        phone,
        amount,
        email,
        socketId: socketRef.current.id,
      });

      toast.info("Check your phone to enter your M-Pesa PIN.");
    } catch (error) {
      const message = error.response?.data?.message || "Payment initiation failed. Please try again.";
      toast.error(message);
      setLoading(false);
      setStatus("failed");
    }
  };

  useEffect(() => {
    const socket = io(process.env.REACT_APP_API_URL || 'http://localhost:5000');
    socketRef.current = socket;

    if (location.state?.checkoutRequestID) {
      setStatus("processing");
      toast.info("Check your phone to complete the payment.");
    }

    socket.on('connect', () => {
      console.log('Payment page socket connected:', socket.id);
    });

    socket.on('payment-success', (data) => {
      toast.success(`Payment of KES ${amount} successful! Your account is now active.`);
      setLoading(false);
      setStatus("success");
      // Redirect to login after successful payment
      navigate('/login', { state: { email } });
    });

    socket.on('payment-failure', (data) => {
      toast.error(data.message || 'Payment was not completed.');
      setLoading(false);
      setStatus("failed");
    });

    return () => {
      socket.off('payment-success');
      socket.off('payment-failure');
      socket.disconnect();
    };
  }, [navigate, amount, email, location.state?.checkoutRequestID]);

  return (
    <div className="container mt-5">
      <form className="card p-4 mx-auto text-center" style={{ maxWidth: 700 }} onSubmit={handlePayment}>
        <h3>Complete Your Registration</h3>
        <p>
          A payment request of <strong>KES 10</strong> was sent to your phone.
          Please enter your M-Pesa PIN to authorize the payment and activate your account.
        </p>

        <div className="mb-3">
          <label htmlFor="payment-phone" className="form-label">Phone number</label>
          <input
            id="payment-phone"
            name="phone"
            type="tel"
            className="form-control"
            placeholder="2547XXXXXXXX"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            aria-describedby="phoneHelp"
            disabled={!!location.state?.checkoutRequestID} // Disable if payment is already initiated
            required
            pattern="^2547\d{8}$"
            inputMode="numeric"
          />
          <div id="phoneHelp" className="form-text">Enter number in format 2547XXXXXXXX (no + or leading 0).</div>
        </div>
        
        <button type="submit" className="btn btn-success" disabled={loading}>
          {loading ? 'Processing...' : 'Pay KES 10'}
        </button>
      </form>

      {status === "success" && <div className="alert alert-success mt-3">Payment Successful! Your account is active.</div>}
      {status === "failed" && <div className="alert alert-danger mt-3">Payment failed. Please try again.</div>}
    </div>
  );
}
