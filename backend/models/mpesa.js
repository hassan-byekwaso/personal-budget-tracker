// backend/services/mpesa.js

const axios = require('axios');

const getDarajaToken = async () => {
  const consumerKey = process.env.MPESA_CONSUMER_KEY;
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');

  const url =
    process.env.MPESA_ENV === 'production'
      ? 'https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials'
      : 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials';

  try {
    const response = await axios.get(url, {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    });
    return response.data.access_token;
  } catch (error) {
    console.error('Error getting Daraja token:', error.response ? error.response.data : error.message);
    throw new Error('Failed to get M-Pesa auth token.');
  }
};

const initiateSTKPush = async ({ phone, amount, accountReference = 'RegFee', description = 'Registration Fee' }) => {
  const token = await getDarajaToken();
  const shortcode = process.env.MPESA_SHORTCODE;
  const passkey = process.env.MPESA_PASSKEY;
  const callbackURL = `${process.env.NGROK_URL}/api/mpesa/callback`;

  const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, -3);
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

  const url =
    process.env.MPESA_ENV === 'production'
      ? 'https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest'
      : 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest';

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline',
    Amount: amount,
    PartyA: phone, // User's phone number
    PartyB: shortcode,
    PhoneNumber: phone,
    CallBackURL: callbackURL,
    AccountReference: accountReference,
    TransactionDesc: description,
  };

  try {
    const response = await axios.post(url, payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return { ...response.data, ResponseCode: '0' }; // MOCK response
  } catch (error) {
    console.error('Error initiating STK push:', error.response ? error.response.data : error.message);
    throw new Error('Failed to initiate M-Pesa STK Push.');
  }
};

module.exports = { initiateSTKPush };