const axios = require('axios');

// Mocked ALATPay client
const createStaticWallet = async (collectionTitle, amount) => {
  console.log(`[Mock ALATPay] Creating static wallet for ${collectionTitle}`);
  
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 500));

  return {
    static_wallet_id: 'mock-wallet-' + Date.now(),
    static_wallet_account_number: '0123' + Math.floor(100000 + Math.random() * 900000), // Mock 10-digit account
    static_wallet_bank_name: 'Wema Bank'
  };
};

module.exports = {
  createStaticWallet
};
