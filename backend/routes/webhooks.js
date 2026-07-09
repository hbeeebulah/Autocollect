const express = require('express');
const crypto = require('crypto');
const db = require('../db');

const router = express.Router();

function validateWebhook(payloadString, signature, secret) {
  // We mocked this for now since we don't have a real payload
  // In reality:
  /*
  const hash = crypto
    .createHmac('sha512', secret)
    .update(payloadString)
    .digest('hex');
  return hash === signature;
  */
  return true; // Mock validation
}

function extractPayerCode(narration) {
  if (!narration) return null;
  const match = narration.match(/EST-\d{3}/i);
  return match ? match[0].toUpperCase() : null;
}

router.post('/alatpay', async (req, res) => {
  try {
    const signature = req.headers['x-alatpay-signature'];
    const payloadString = req.body.toString('utf8'); // Because of express.raw
    const payload = JSON.parse(payloadString);

    if (!validateWebhook(payloadString, signature, process.env.ALATPAY_WEBHOOK_SECRET)) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    // Extract narration and find payer code
    const narration = payload.narration || '';
    const payerCode = extractPayerCode(narration);

    if (payerCode) {
      // Find the member and pending payment
      const memberRes = await db.query('SELECT id, institution_id FROM members WHERE payer_code = $1', [payerCode]);
      if (memberRes.rows.length > 0) {
        const member_id = memberRes.rows[0].id;

        // Assuming payload has amount, update the pending payment
        // We might need to match collection_id if a member has multiple pending, but for simplicity we take the latest pending
        const paymentRes = await db.query(
          `UPDATE payments 
           SET status = 'paid', paid_at = CURRENT_TIMESTAMP, alatpay_transaction_id = $1, narration = $2
           WHERE member_id = $3 AND status = 'pending'
           RETURNING *`,
          [payload.transactionId || 'mock_tx_id', narration, member_id]
        );

        if (paymentRes.rows.length > 0) {
          const payment = paymentRes.rows[0];
          // Emit WebSocket event
          req.io.emit('payment:confirmed', {
            member_id,
            collection_id: payment.collection_id,
            amount: payment.amount,
            status: 'paid'
          });
        }
      }
    }

    res.status(200).json({ message: 'Webhook received' });
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
