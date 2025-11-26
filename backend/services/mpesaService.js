// backend/services/mpesaService.js

const axios = require('axios');

const isProduction = (process.env.MPESA_ENV === 'production');
const base = isProduction ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';

function getTimestamp() {
  const pad = (n) => String(n).padStart(2, '0');
  const d = new Date();
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`; // YYYYMMDDHHMMSS
}

async function getDarajaToken() {
  const consumerKey = process.env.MPESA_CONSUMER_KEY;
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
  if (!consumerKey || !consumerSecret) throw new Error('Missing MPESA consumer key/secret in env');

  const url = `${base}/oauth/v1/generate?grant_type=client_credentials`;
  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');

  try {
    console.log('[mpesaService] requesting token from', url);
    const r = await axios.get(url, { headers: { Authorization: `Basic ${auth}` }, timeout: 10000 });
    console.log('[mpesaService] token received (truncated):', String(r.data.access_token).slice(0, 20), '..., expires_in:', r.data.expires_in);
    return r.data.access_token;
  } catch (err) {
    console.error('[mpesaService] getDarajaToken error:', err.response?.data || err.message);
    throw err;
  }
}

/**
 * Initiate STK Push (uses MPESA_ env vars present in your backend/.env)
 * expects phone in 2547XXXXXXXX format and amount positive
 */
async function initiateSTKPush({ phone, amount, accountReference = 'RegFee', description = 'Registration Fee' }) {
  if (!phone || !/^2547\d{8}$/.test(phone)) throw new Error('Phone must be in format 2547XXXXXXXX');
  if (!amount || Number(amount) <= 0) throw new Error('Amount must be a positive number');

  const token = await getDarajaToken();

  const shortcode = process.env.MPESA_SHORTCODE || process.env.MPESA_SHORT_CODE;
  const passkey = process.env.MPESA_PASSKEY;
  const partyB = process.env.MPESA_PARTY_B || shortcode;
  const callbackURL = process.env.MPESA_CALLBACK_URL;

  if (!shortcode || !passkey || !callbackURL) throw new Error('Missing MPESA_SHORTCODE / MPESA_PASSKEY / MPESA_CALLBACK_URL in env');

  const timestamp = getTimestamp();
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline',
    Amount: Number(amount),
    PartyA: phone,
    PartyB: partyB,
    PhoneNumber: phone,
    CallBackURL: callbackURL,
    AccountReference: accountReference,
    TransactionDesc: description,
  };

  const url = `${base}/mpesa/stkpush/v1/processrequest`;

  console.log('[mpesaService] STK payload:', { BusinessShortCode: payload.BusinessShortCode, Amount: payload.Amount, PartyA: payload.PartyA, CallBackURL: payload.CallBackURL, Timestamp: payload.Timestamp });

  try {
    const r = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    });
    console.log('[mpesaService] STK response:', r.status, r.data);
    return r.data; // real Daraja response with CheckoutRequestID
  } catch (err) {
    console.error('[mpesaService] initiateSTKPush error:', err.response ? { status: err.response.status, data: err.response.data } : err.message);
    throw err;
  }
}

module.exports = { initiateSTKPush };