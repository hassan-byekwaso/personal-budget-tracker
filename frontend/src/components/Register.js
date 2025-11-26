// frontend/src/components/Register.js
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { toast } from 'react-toastify';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!phone) {
      toast.error('Phone number is required.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/register-pay', {
        username: form.username,
        email: form.email,
        password: form.password,
        phone,
      });
      toast.success(res.data?.message || 'STK push sent. Please complete payment.');
      navigate('/payment', { state: { email: form.email, phone: phone, checkoutRequestID: res.data.checkoutRequestID } });
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-5">
      <form onSubmit={submit} className="card p-4 mx-auto" style={{ maxWidth: 480 }} noValidate>
        <h2 className="h5">Create account</h2>

        <div className="mb-3">
          <label htmlFor="reg-username" className="form-label">Username</label>
          <input
            id="reg-username"
            name="username"
            type="text"
            className="form-control"
            placeholder="e.g. hassan123"
            value={form.username}
            onChange={onChange}
            autoComplete="username"
            required
          />
        </div>

        <div className="mb-3">
          <label htmlFor="reg-email" className="form-label">Email address</label>
          <input
            id="reg-email"
            name="email"
            type="email"
            className="form-control"
            placeholder="you@example.com"
            value={form.email}
            onChange={onChange}
            autoComplete="email"
            required
          />
        </div>

        <div className="mb-3">
          <label htmlFor="reg-password" className="form-label">Password</label>
          <input
            id="reg-password"
            name="password"
            type="password"
            className="form-control"
            placeholder="Create a secure password"
            value={form.password}
            onChange={onChange}
            autoComplete="new-password"
            required
          />
        </div>

        <div className="mb-3">
          <label htmlFor="reg-phone" className="form-label">Phone Number</label>
          <input
            id="reg-phone"
            name="phone"
            type="tel"
            className="form-control"
            placeholder="2547XXXXXXXX"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            required
            pattern="^2547\d{8}$"
            inputMode="numeric"
          />
          <div className="form-text">Enter number in format 2547XXXXXXXX.</div>
        </div>

        <button type="submit" className="btn btn-success w-100" disabled={loading}>
          {loading ? 'Registering...' : 'Register'}
        </button>
      </form>
      <p className="mt-3 text-center">
        Already have an account? <Link to="/login">Log In</Link>
      </p>
    </div>
  );
}