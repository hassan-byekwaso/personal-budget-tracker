const axios = require('axios');

const isProduction = process.env.MPESA_ENV === 'production' || process.env.NODE_ENV === 'production';
const base = isProduction ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';

function getTimestamp() {
  const pad = (n) => String(n).padStart(2, '0');
  const d = new Date();
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`; // YYYYMMDDHHMMSS
}

async function getDarajaToken() {
  const consumerKey = process.env.CONSUMER_KEY;
  const consumerSecret = process.env.CONSUMER_SECRET;
  if (!consumerKey || !consumerSecret) throw new Error('Missing CONSUMER_KEY or CONSUMER_SECRET in env');

  const url = `${base}/oauth/v1/generate?grant_type=client_credentials`;
  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');

  try {
    console.log('[MPESA] Requesting OAuth token from', url);
    const r = await axios.get(url, {
      headers: { Authorization: `Basic ${auth}` },
      timeout: 10000,
    });
    console.log('[MPESA] OAuth token received (truncated):', String(r.data.access_token).slice(0, 20), '..., expires_in:', r.data.expires_in);
    return r.data.access_token;
  } catch (err) {
    console.error('[MPESA] Error getting token:', err.response?.data || err.message);
    throw err;
  }
}

/**
 * initiateSTKPush({ phone: '2547xxxxxxxx', amount: 10, accountReference: 'Ref', description: 'Desc' })
 * Uses env vars: CONSUMER_KEY, CONSUMER_SECRET, SHORTCODE, PASSKEY, CALLBACK_URL
 */
async function initiateSTKPush({ phone, amount, accountReference = 'RegFee', description = 'Registration Fee' }) {
  // Validate phone and amount
  if (!phone || !/^2547\d{8}$/.test(phone)) {
    throw new Error('Phone must be in format 2547XXXXXXXX');
  }
  if (!amount || Number(amount) <= 0) {
    throw new Error('Amount must be a positive number');
  }

  const token = await getDarajaToken();

  const shortcode = process.env.SHORTCODE;
  const passkey = process.env.PASSKEY;
  const partyB = process.env.PARTY_B || shortcode;
  const callbackURL = process.env.CALLBACK_URL;

  if (!shortcode || !passkey || !callbackURL) {
    throw new Error('Missing SHORTCODE, PASSKEY or CALLBACK_URL in env');
  }

  const timestamp = getTimestamp(); // YYYYMMDDHHMMSS
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

  const url = `${base}/mpesa/stkpush/v1/processrequest`;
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

  console.log('[MPESA] STK push payload:', { BusinessShortCode: payload.BusinessShortCode, Amount: payload.Amount, PartyA: payload.PartyA, CallBackURL: payload.CallBackURL, Timestamp: payload.Timestamp });

  try {
    const r = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    });
    console.log('[MPESA] STK push response:', r.status, r.data);
    return r.data; // return real API response (contains CheckoutRequestID on success)
  } catch (err) {
    console.error('[MPESA] Error initiating STK push:', err.response ? { status: err.response.status, data: err.response.data } : err.message);
    throw err;
  }
}

module.exports = { initiateSTKPush };