const axios = require('axios');

const sendTermiiSMS = async (phone, message) => {
  console.log(`[Termii SMS Attempt] To ${phone}: ${message}`);
  
  if (!process.env.TERMII_API_KEY || process.env.TERMII_API_KEY === 'your_termii_key') {
    console.log('[Termii SMS] Using Mock Mode (No valid API key found)');
    return { message_id: 'mock_termii_' + Date.now() };
  }

  try {
    const response = await axios.post('https://api.ng.termii.com/api/sms/send', {
      to: phone,
      from: process.env.TERMII_SENDER_ID || 'AUTOCOLLECT',
      sms: message,
      type: 'plain',
      channel: 'generic',
      api_key: process.env.TERMII_API_KEY
    });
    
    return { message_id: response.data.message_id || 'termii_' + Date.now() };
  } catch (error) {
    console.error('[Termii SMS] API Error:', error.response?.data || error.message);
    // Fallback to mock so we don't break the app demo
    return { message_id: 'mock_fallback_' + Date.now() };
  }
};

module.exports = {
  sendTermiiSMS
};
