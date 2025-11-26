// backend/lib/daraja.js
// Daraja helper: get access token & perform STK Push
// Uses Safaricom Daraja sandbox endpoints

const axios = require('axios');
const qs = require('qs');

const isSandbox = true;
const base = isSandbox ? 'https://sandbox.safaricom.co.ke' : 'https://api.safaricom.co.ke';

async function getToken() {
  const url = `${base}/oauth/v1/generate?grant_type=client_credentials`;
  const auth = Buffer.from(`${process.env.CONSUMER_KEY}:${process.env.CONSUMER_SECRET}`).toString('base64');
  try {
    const r = await axios.get(url, { headers: { Authorization: `Basic ${auth}` } });
    console.log('OAuth token response', r.data);
    return r.data.access_token;
  } catch (err) {
    console.error('getToken error', err?.response?.data || err.message);
    throw err;
  }
}

function getTimestamp() {
  const pad = (n) => String(n).padStart(2, '0');
  const d = new Date();
  return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

/**
 * STK Push (CustomerPayBillOnline)
 * phone: in format 2547XXXXXXXX or 07XXXXXXXX (daraja expects 2547... ideally)
 * amount: number or string
 * accountRef: order id or description
 */
const stkPush = async ({ phone, amount, accountRef }) => {
  const token = await getToken();
  const timestamp = getTimestamp();
  const password = Buffer.from(`${process.env.SHORTCODE}${process.env.PASSKEY}${timestamp}`).toString('base64');

  const body = {
    BusinessShortCode: process.env.SHORTCODE,
    Password: password,
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline',
    Amount: Number(amount),
    PartyA: phone,         // msisdn paying
    PartyB: process.env.PARTY_B || process.env.SHORTCODE,     // till/shortcode receiving
    PhoneNumber: phone,
    CallBackURL: process.env.CALLBACK_URL,
    AccountReference: accountRef || 'Budget Tracker',
    TransactionDesc: 'Payment for Personal Budget Tracker',
  };

  console.log('STK push payload', body);
  try {
    const url = `${base}/mpesa/stkpush/v1/processrequest`;
    const r = await axios.post(url, body, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      timeout: 15000
    });
    console.log('STK push response status', r.status, r.data);
    return r.data; // includes MerchantRequestID and CheckoutRequestID
  } catch (err) {
    console.error('stkPush request error', err?.response?.status, err?.response?.data || err.message);
    throw err;
  }
};

module.exports = { stkPush };
