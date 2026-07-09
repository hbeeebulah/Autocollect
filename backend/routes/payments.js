const express = require('express');
const db = require('../db');
const router = express.Router();

// Mock endpoints for payment flows

// POST /pay/bank-details/initiate
router.post('/bank-details/initiate', async (req, res) => {
  try {
    const { collection_id, member_id, account_number } = req.body;
    
    // Check if pending payment exists
    const paymentCheck = await db.query(
      'SELECT id FROM payments WHERE collection_id = $1 AND member_id = $2 AND status = $3',
      [collection_id, member_id, 'pending']
    );

    if (paymentCheck.rows.length === 0) {
      return res.status(404).json({ error: 'No pending payment found' });
    }

    // In a real scenario, this calls ALATPay sendOtp API
    console.log(`[Mock ALATPay] Initiating Bank Details flow for account ${account_number}`);
    
    // Return mock transactionId
    const transactionId = 'mock_tx_' + Date.now();

    res.json({ transactionId, message: 'OTP sent to registered phone number' });
  } catch (error) {
    console.error('Bank Details Initiate Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /pay/bank-details/validate
router.post('/bank-details/validate', async (req, res) => {
  try {
    const { transactionId, otp, collection_id, member_id } = req.body;

    // In a real scenario, calls ALATPay validateAndPay
    console.log(`[Mock ALATPay] Validating OTP ${otp} for tx ${transactionId}`);
    
    // Simulate successful debit
    const paymentRes = await db.query(
      `UPDATE payments 
       SET status = 'paid', paid_at = CURRENT_TIMESTAMP, payment_method = 'bank_details', alatpay_transaction_id = $1
       WHERE collection_id = $2 AND member_id = $3 AND status = 'pending'
       RETURNING *`,
      [transactionId, collection_id, member_id]
    );

    if (paymentRes.rows.length > 0) {
      const payment = paymentRes.rows[0];
      req.io.emit('payment:confirmed', {
        member_id,
        collection_id,
        amount: payment.amount,
        status: 'paid'
      });
      res.json({ success: true, message: 'Payment successful', payment });
    } else {
      res.status(400).json({ error: 'Payment already processed or not found' });
    }

  } catch (error) {
    console.error('Bank Details Validate Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /pay/ussd/initiate
router.post('/ussd/initiate', async (req, res) => {
  try {
    const { collection_id, member_id, phone_number, bank_code } = req.body;

    // Check if pending payment exists
    const paymentCheck = await db.query(
      'SELECT id, amount FROM payments WHERE collection_id = $1 AND member_id = $2 AND status = $3',
      [collection_id, member_id, 'pending']
    );

    if (paymentCheck.rows.length === 0) {
      return res.status(404).json({ error: 'No pending payment found' });
    }

    const amount = paymentCheck.rows[0].amount;

    // In real scenario, calls ALATPay Phone Number API
    console.log(`[Mock ALATPay] Generating USSD code for bank ${bank_code} amount ${amount}`);

    const ussdString = `*${bank_code}*000*000#`; // Mock format
    
    res.json({ ussdString, message: 'Please dial the USSD code to complete payment' });
  } catch (error) {
    console.error('USSD Initiate Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
