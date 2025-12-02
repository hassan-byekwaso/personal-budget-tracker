// src/components/Login.js
import React, { useState } from 'react';
import api from '../api';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../contexts/AuthContext';
import { useEffect } from 'react';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setUser } = useAuth();
  const [form, setForm] = useState({ email: location.state?.email || '', password: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // This effect handles the redirect from the Payment page.
    if (location.state?.fromPayment) {
      toast.info('Please log in to access your account.');
      // By using navigate with replace, we remove the state from the history
      // so the message doesn't show again on refresh.
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, navigate, location.pathname]);

  const submit = async (e) => {
    e.preventDefault();

    // ✅ Frontend validation before sending request
    if (!form.email || !form.password) {
      toast.error('Please enter both email and password');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email: form.email, password: form.password });
      const { token, user } = res.data;

      // Save auth data
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      setUser(user);

      // Redirect to home
      navigate('/');
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message || 'Login failed';

      if (status === 403) {
        toast.info(msg);
        navigate('/payment', { state: { email: form.email } });
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-4 mx-auto" style={{ maxWidth: 480 }} noValidate>
      <h2 id="login-title" className="h5">Sign in</h2>

      <div className="mb-3">
        <label htmlFor="login-email" className="form-label">Email address</label>
        <input
          id="login-email"
          name="email"
          type="email"
          className="form-control"
          placeholder="you@example.com"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
        />
      </div>

      <div className="mb-3">
        <label htmlFor="login-password" className="form-label">Password</label>
        <input
          id="login-password"
          name="password"
          type="password"
          className="form-control"
          placeholder="••••••••"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
        />
      </div>

      <button
        type="submit"
        className="btn btn-primary w-100"
        disabled={loading}
      >
        {loading ? 'Signing in...' : 'Login'}
      </button>
    </form>
  );
}
