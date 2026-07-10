const express = require('express');
const db = require('../db');
const router = express.Router();

// GET /pay/:payerCode
router.get('/:payerCode', async (req, res) => {
  try {
    const { payerCode } = req.params;
    
    // Find member by payer_code
    const memberRes = await db.query(
      `SELECT m.id as member_id, m.name as resident_name, m.unit_number,
              c.id as collection_id, c.title, c.amount_per_member, c.due_date,
              c.static_wallet_account_number, c.static_wallet_bank_name,
              i.name as estate_name
       FROM members m
       JOIN collections c ON m.institution_id = c.institution_id
       JOIN institutions i ON m.institution_id = i.id
       WHERE m.payer_code = $1`,
      [payerCode]
    );

    if (memberRes.rows.length === 0) {
      return res.status(404).json({ error: 'Payer code not found' });
    }

    // We assume the most recent active collection or match via pending payment
    // For simplicity of this demo, we'll just get the pending payment for this member
    const paymentCheck = await db.query(
      'SELECT amount FROM payments WHERE member_id = $1 AND status = $2 ORDER BY created_at DESC LIMIT 1',
      [memberRes.rows[0].member_id, 'pending']
    );

    const amount = paymentCheck.rows.length > 0 ? paymentCheck.rows[0].amount : memberRes.rows[0].amount_per_member;

    res.json({
      estate_name: memberRes.rows[0].estate_name,
      resident_name: memberRes.rows[0].resident_name,
      unit_number: memberRes.rows[0].unit_number,
      amount: amount,
      due_date: memberRes.rows[0].due_date,
      account_number: memberRes.rows[0].static_wallet_account_number,
      bank_name: memberRes.rows[0].static_wallet_bank_name,
      payer_code: payerCode,
      collection_id: memberRes.rows[0].collection_id,
      member_id: memberRes.rows[0].member_id
    });
  } catch (error) {
    console.error('Fetch Payer Details Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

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
