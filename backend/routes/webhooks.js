const express = require('express');
const db = require('../db');

const router = express.Router();

function validateWebhook(payloadString, signature, secret) {
  // Mock validation until real webhook signature format is confirmed
  return true;
}

function extractPayerCode(narration) {
  if (!narration) return null;
  const match = String(narration).match(/EST-\d{3}/i);
  return match ? match[0].toUpperCase() : null;
}

function extractReference(payload) {
  return (
    payload.paymentReference ||
    payload.paymentLinkReference ||
    payload.reference ||
    payload.data?.paymentReference ||
    payload.data?.paymentLinkReference ||
    payload.transactions?.id ||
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

    const reference = extractReference(payload);
    const narration = payload.narration || payload.description || '';
    const payerCode = extractPayerCode(narration);

    let paymentRes;

    // Prefer matching by payment link reference
    if (reference) {
      paymentRes = await db.query(
        `UPDATE payments
         SET status = 'paid',
             paid_at = CURRENT_TIMESTAMP,
             payment_method = 'payment_link',
             alatpay_transaction_id = $1,
             narration = COALESCE($2, narration)
         WHERE payment_link_reference = $3 AND status = 'pending'
         RETURNING *`,
        [reference, narration || null, reference]
      );
    }

    // Fallback: match by payer code in narration (legacy transfer flow)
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
               alatpay_transaction_id = $1,
               narration = $2,
               payment_method = COALESCE(payment_method, 'payment_link')
           WHERE member_id = $3 AND status = 'pending'
           RETURNING *`,
          [reference || payload.transactionId || 'webhook_tx', narration, memberRes.rows[0].id]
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
