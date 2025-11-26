// src/components/Navbar.js
import React from 'react';
import { Link } from 'react-router-dom';

export default function Navbar({ user, onLogout }) {
  return (
    <nav className="navbar navbar-expand bg-light p-3">
      <div className="container">
        <Link to="/" className="navbar-brand">BudgetTracker</Link>
        <div>
          {user ? (
            <>
              <span className="navbar-text me-3">Hi, {user.name}</span>
              <button className="btn btn-danger" onClick={onLogout}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-primary me-2">Login</Link>
              <Link to="/register" className="btn btn-secondary">Register</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}