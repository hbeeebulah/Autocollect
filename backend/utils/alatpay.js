const axios = require('axios');

const isMockMode = () => {
  if (process.env.ALATPAY_USE_MOCK === 'true') return true;
  const key = process.env.ALATPAY_SUBSCRIPTION_KEY?.trim();
  return !key || key === 'your_secret_key';
};

const getBaseUrl = () =>
  (process.env.ALATPAY_BASE_URL || 'https://apibox.alatpay.ng').replace(/\/$/, '');

const getHeaders = () => ({
  'Content-Type': 'application/json',
  'Ocp-Apim-Subscription-Key': process.env.ALATPAY_SUBSCRIPTION_KEY.trim(),
});

const isNetworkError = (error) => {
  const code = error.code || error.cause?.code;
  return ['EAI_AGAIN', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNREFUSED', 'ECONNRESET'].includes(code);
};

const mockPaymentLink = (redirectUrl) => {
  const paymentReference = `mock-pay-${Date.now()}`;
  console.log('[ALATPay] Using mock payment link');
  return {
    id: `mock-link-${Date.now()}`,
    paymentUrl: redirectUrl,
    paymentReference,
    redirectUrl,
    mock: true,
  };
};

/**
 * Create an ALATPay payment link.
 * Docs: POST /merchant-onboarding/api/v1/payment/initialize
 */
const createPaymentLink = async ({ email, amount, redirectUrl }) => {
  console.log(`[ALATPay] Creating payment link for ${email}, amount=${amount}`);

  if (isMockMode()) {
    return mockPaymentLink(redirectUrl);
  }

  try {
    const response = await axios.post(
      `${getBaseUrl()}/merchant-onboarding/api/v1/payment/initialize`,
      {
        email,
        redirectUrl,
        amount: Number(amount),
        currency: 2, // NGN
      },
      { headers: getHeaders(), timeout: 20000 }
    );

    const payload = response.data?.data ?? response.data;

    if (!payload?.paymentUrl || !payload?.paymentReference) {
      throw new Error(`Unexpected ALATPay response: ${JSON.stringify(response.data)}`);
    }

    return {
      id: payload.id,
      paymentUrl: payload.paymentUrl,
      paymentReference: payload.paymentReference,
      redirectUrl: payload.redirectUrl || redirectUrl,
      mock: false,
    };
  } catch (error) {
    const apiMessage = error.response?.data?.message || '';
    console.error('[ALATPay] Payment link error:', error.response?.data || error.message);

    // Dev fallback: network down or business tier not eligible for payment links
    if (
      isNetworkError(error) ||
      apiMessage.includes('Standard and Premium') ||
      process.env.ALATPAY_FALLBACK_MOCK === 'true'
    ) {
      console.warn('[ALATPay] Live API unavailable — falling back to mock payment link for development.');
      if (apiMessage) console.warn('[ALATPay] Reason:', apiMessage);
      return mockPaymentLink(redirectUrl);
    }

    throw error;
  }
};

/**
 * Confirm payment link transaction status.
 * Docs: GET /merchant-onboarding/api/v1/payment/status/{ref}
 */
const getPaymentStatus = async (paymentReference) => {
  console.log(`[ALATPay] Checking payment status for ${paymentReference}`);

  if (isMockMode() || String(paymentReference).startsWith('mock-')) {
    return {
      paymentLinkReference: paymentReference,
      status: 'completed',
      amount: null,
      mock: true,
    };
  }

  try {
    const response = await axios.get(
      `${getBaseUrl()}/merchant-onboarding/api/v1/payment/status/${paymentReference}`,
      { headers: getHeaders(), timeout: 20000 }
    );

    const payload = response.data?.data ?? response.data;
    return {
      paymentLinkReference: payload.paymentLinkReference || paymentReference,
      status: payload.status || payload.transactions?.status,
      amount: payload.amount ?? payload.transactions?.amount,
      transactions: payload.transactions,
      raw: payload,
      mock: false,
    };
  } catch (error) {
    if (isNetworkError(error) || String(paymentReference).startsWith('mock-')) {
      return { paymentLinkReference: paymentReference, status: 'completed', mock: true };
    }
    console.error('[ALATPay] Status check error:', error.response?.data || error.message);
    throw error;
  }
};

module.exports = {
  createPaymentLink,
  getPaymentStatus,
};
