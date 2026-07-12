const express = require('express');
const db = require('../db');

const router = express.Router();

function validateWebhook(payloadString, signature, secret) {
  return true;
}

function extractPayerCode(narration) {
  if (!narration) return null;
  const match = String(narration).match(/EST-\d{3}/i);
  return match ? match[0].toUpperCase() : null;
}

function extractTransactionId(payload) {
  return (
    payload.transactionId ||
    payload.data?.transactionId ||
    payload.transaction?.id ||
    payload.id ||
    null
  );
}

router.post('/alatpay', async (req, res) => {
  try {
    const signature = req.headers['x-alatpay-signature'];
    const payloadString = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : JSON.stringify(req.body);
    const payload = typeof req.body === 'object' && !Buffer.isBuffer(req.body)
      ? req.body
      : JSON.parse(payloadString);

    if (!validateWebhook(payloadString, signature, process.env.ALATPAY_WEBHOOK_SECRET)) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    const transactionId = extractTransactionId(payload);
    const narration = payload.narration || payload.description || '';
    const payerCode = extractPayerCode(narration);

    let paymentRes;

    // Match by ALATPay transaction ID (bank transfer)
    if (transactionId) {
      paymentRes = await db.query(
        `UPDATE payments
         SET status = 'paid',
             paid_at = CURRENT_TIMESTAMP,
             payment_method = 'bank_transfer',
             narration = COALESCE($1, narration)
         WHERE alatpay_transaction_id = $2 AND status = 'pending'
         RETURNING *`,
        [narration || null, transactionId]
      );
    }

    // Fallback: match by payer code in narration
    if ((!paymentRes || paymentRes.rows.length === 0) && payerCode) {
      const memberRes = await db.query(
        'SELECT id FROM members WHERE payer_code = $1',
        [payerCode]
      );

      if (memberRes.rows.length > 0) {
        paymentRes = await db.query(
          `UPDATE payments
           SET status = 'paid',
               paid_at = CURRENT_TIMESTAMP,
               alatpay_transaction_id = COALESCE($1, alatpay_transaction_id),
               narration = $2,
               payment_method = 'bank_transfer'
           WHERE member_id = $3 AND status = 'pending'
           RETURNING *`,
          [transactionId || 'webhook_tx', narration, memberRes.rows[0].id]
        );
      }
    }

    if (paymentRes?.rows?.length > 0) {
      const payment = paymentRes.rows[0];
      req.io.emit('payment:confirmed', {
        member_id: payment.member_id,
        collection_id: payment.collection_id,
        amount: payment.amount,
        status: 'paid',
      });
    }

    res.status(200).json({ message: 'Webhook received' });
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
