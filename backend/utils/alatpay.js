const axios = require('axios');

const getBaseUrl = () =>
  (process.env.ALATPAY_BASE_URL || 'https://apibox.alatpay.ng').replace(/\/$/, '');

const getConfig = () => {
  const subscriptionKey = process.env.ALATPAY_SUBSCRIPTION_KEY?.trim();
  const businessId = process.env.ALATPAY_BUSINESS_ID?.trim();

  if (!subscriptionKey || subscriptionKey === 'your_secret_key') {
    throw new Error('ALATPAY_SUBSCRIPTION_KEY is not configured in backend/.env');
  }
  if (!businessId) {
    throw new Error('ALATPAY_BUSINESS_ID is not configured in backend/.env');
  }

  return { subscriptionKey, businessId };
};

const getHeaders = () => {
  const { subscriptionKey } = getConfig();
  return {
    'Content-Type': 'application/json',
    'Ocp-Apim-Subscription-Key': subscriptionKey,
  };
};

const splitName = (fullName = '') => {
  const parts = String(fullName).trim().split(/\s+/);
  return {
    firstName: parts[0] || 'Member',
    lastName: parts.slice(1).join(' ') || 'User',
  };
};

const formatAlatpayError = (error) => {
  if (error.response?.data) {
    const body = error.response.data;
    const message = body.message || body.error || JSON.stringify(body);
    return new Error(`ALATPay API error (${error.response.status}): ${message}`);
  }
  if (error.code === 'EAI_AGAIN' || error.code === 'ENOTFOUND') {
    return new Error('Cannot reach ALATPay API (apibox.alatpay.ng). Check your internet connection and DNS.');
  }
  return error;
};

/**
 * Generate a virtual account for bank transfer.
 * POST /bank-transfer/api/v1/bankTransfer/virtualAccount
 * https://docs.alatpay.ng/bank-transfer
 */
const createVirtualAccount = async ({
  email,
  phone,
  name,
  amount,
  orderId,
  description,
  businessName,
  payerCode,
}) => {
  const { businessId } = getConfig();
  const { firstName, lastName } = splitName(name);

  console.log(`[ALATPay] Creating virtual account for ${email}, amount=${amount}, orderId=${orderId}`);

  try {
    const response = await axios.post(
      `${getBaseUrl()}/bank-transfer/api/v1/bankTransfer/virtualAccount`,
      {
        businessId,
        businessName: businessName || process.env.ALATPAY_BUSINESS_NAME || 'AutoCollect',
        amount: Number(amount),
        currency: 'NGN',
        orderId,
        description: description || `AutoCollect payment ${payerCode || orderId}`,
        channel: '2',
        customer: {
          email,
          phone: phone || '',
          firstName,
          lastName,
          metadata: payerCode || orderId,
        },
      },
      { headers: getHeaders(), timeout: 30000 }
    );

    if (response.data?.status === false) {
      throw new Error(response.data.message || 'ALATPay rejected virtual account request');
    }

    const payload = response.data?.data ?? response.data;
    const accountNumber = payload.virtualBankAccountNumber || payload.virtualAccountNumber;

    if (!accountNumber) {
      throw new Error(`ALATPay returned no account number: ${JSON.stringify(response.data)}`);
    }

    console.log(`[ALATPay] Virtual account created: ${accountNumber}, tx=${payload.transactionId}`);

    return {
      transactionId: payload.transactionId || payload.id,
      orderId: payload.orderId || orderId,
      virtualAccountNumber: accountNumber,
      virtualBankCode: payload.virtualBankCode || payload.businessBankCode,
      virtualBankName: payload.virtualBankName || 'Wema Bank',
      amount: payload.amount ?? amount,
      expiredAt: payload.expiredAt,
      status: payload.status,
      payerCode,
    };
  } catch (error) {
    console.error('[ALATPay] Virtual account error:', error.response?.data || error.message);
    throw formatAlatpayError(error);
  }
};

/**
 * Confirm bank transfer transaction status.
 * GET /bank-transfer/api/v1/bankTransfer/transactions/{transactionId}
 */
const getTransactionStatus = async (transactionId) => {
  console.log(`[ALATPay] Checking transaction status for ${transactionId}`);

  try {
    const response = await axios.get(
      `${getBaseUrl()}/bank-transfer/api/v1/bankTransfer/transactions/${transactionId}`,
      { headers: getHeaders(), timeout: 30000 }
    );

    if (response.data?.status === false) {
      throw new Error(response.data.message || 'ALATPay could not fetch transaction status');
    }

    const payload = response.data?.data ?? response.data;
    const status = payload.transactionStatus || payload.status || payload.transaction?.status;

    return {
      transactionId,
      status,
      transactionStatus: status,
      amount: payload.amount,
      raw: payload,
    };
  } catch (error) {
    console.error('[ALATPay] Transaction status error:', error.response?.data || error.message);
    throw formatAlatpayError(error);
  }
};

const generateOrderId = (paymentId) =>
  `AC-${String(paymentId).replace(/-/g, '').slice(0, 12)}-${Date.now()}`;

module.exports = {
  createVirtualAccount,
  getTransactionStatus,
  generateOrderId,
};
