// src/components/Dashboard.js
// Shows all transactions, totals, and allows edit/delete (owner only)

import React, { useEffect, useState } from 'react';
import api from '../api';
import { Link } from 'react-router-dom';

export default function Dashboard({ user }) {
  const [txs, setTxs] = useState([]);

  const fetchTxs = async () => {
    try {
      const res = await api.get('/transactions');
      setTxs(res.data);
    } catch (err) {
      console.error('Fetch txs error', err.message);
    }
  };

  useEffect(() => {
    fetchTxs();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this transaction?')) return;
    try {
      await api.delete(`/transactions/${id}`);
      setTxs(txs.filter(t => t._id !== id));
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = income - expense;

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4>Your Dashboard</h4>
        <div>
          <span className="me-3">Income: <strong className="text-success">KES {income.toFixed(2)}</strong></span>
          <span className="me-3">Expense: <strong className="text-danger">KES {expense.toFixed(2)}</strong></span>
          <span>Balance:
            <strong className={
              balance > 0 ? 'text-success' :
              balance < 0 ? 'text-danger' :
              'text-dark'
            }>KES {balance.toFixed(2)}</strong>
          </span>
        </div>
      </div>

      <div className="mb-3">
        <Link to="/add" className="btn btn-success">Add Transaction</Link>
      </div>

      <table className="table table-striped">
        <thead>
          <tr>
            <th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Amount</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {txs.map(tx => (
            <tr key={tx._id}>
              <td>{new Date(tx.date).toLocaleString()}</td>
              <td>{tx.type}</td>
              <td>{tx.category}</td>
              <td>{tx.description}</td>
              <td>KES {tx.amount.toFixed(2)}</td>
              <td>
                <Link to={`/edit/${tx._id}`} className="btn btn-sm btn-outline-primary me-2">Edit</Link>
                <button className="btn btn-sm btn-danger" onClick={() => handleDelete(tx._id)}>Delete</button>
              </td>
            </tr>
          ))}
          {txs.length === 0 && (
            <tr><td colSpan="6">No transactions yet.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
