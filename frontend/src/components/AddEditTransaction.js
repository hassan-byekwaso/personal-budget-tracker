// src/components/AddEditTransaction.js
// Single file handles both Add and Edit using React Router param

import React, { useState, useEffect } from 'react';
import api from '../api';
import { useNavigate, useParams } from 'react-router-dom';

export default function AddEditTransaction() {
  const nav = useNavigate();
  const { id } = useParams(); // if editing, id will be present
  const [form, setForm] = useState({ type: 'expense', category: '', amount: '', description: '', date: '' });
  const [options, setOptions] = useState({ categories: [], descriptions: [] });
  const [loading, setLoading] = useState(false);
  const quickAmounts = [100, 500, 1000, 5000, 20000];

  useEffect(() => {
    // Fetch categories on component mount
    // Assuming the options endpoint now returns descriptions as well
    api.get('/transactions/options').then(res => setOptions(res.data));

    if (id) { // if editing, load existing transaction
      // load existing transaction
      setLoading(true);
      api.get('/transactions') // fetch all and filter (no dedicated GET /:id route)
        .then(res => {
          const tx = res.data.find(t => t._id === id);
          if (tx) setForm({ type: tx.type, category: tx.category || '', amount: tx.amount, description: tx.description || '', date: tx.date });
          setLoading(false);
        })
        .catch(err => {
          console.error(err);
          setLoading(false);
        });
    }
  }, [id]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      if (id) {
        await api.put(`/transactions/${id}`, form);
      } else {
        await api.post('/transactions', form);
      }
      nav('/');
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  if (loading) return <p>Loading...</p>;

  return (
    <div className="card p-4" style={{ maxWidth: 700 }}>
      <h5>{id ? 'Edit Transaction' : 'Add Transaction'}</h5>
      <form onSubmit={submit}>
        <select className="form-select my-2" value={form.type} onChange={e => setForm({...form, type: e.target.value})}>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>

        <select className="form-select my-2" value={form.category} onChange={e => setForm({...form, category: e.target.value})} required>
          <option value="" disabled>-- Select Category --</option>
          {options.categories.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <div className="mb-2">
          <input className="form-control" placeholder="Amount" type="number" value={form.amount} onChange={e => setForm({...form, amount: Number(e.target.value)})} required />
          <div className="mt-2">
            {quickAmounts.map(amt => (
              <button key={amt} type="button" className="btn btn-outline-secondary btn-sm me-2" onClick={() => setForm({...form, amount: amt})}>
                {amt.toLocaleString()}
              </button>
            ))}
          </div>
        </div>

        <input list="description-options" className="form-control my-2" placeholder="Description" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
        <datalist id="description-options">
          {options.descriptions && options.descriptions.map(desc => <option key={desc} value={desc} />)}
        </datalist>

        <input className="form-control my-2" placeholder="Date (optional)" type="datetime-local" value={form.date ? new Date(form.date).toISOString().slice(0,16) : ''} onChange={e => setForm({...form, date: e.target.value ? new Date(e.target.value).toISOString() : ''})} />
        <button className="btn btn-primary">{id ? 'Update' : 'Add'}</button>
      </form>
    </div>
  );
}
