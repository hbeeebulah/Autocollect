const express = require('express');
const db = require('../db');
const { createPaymentLink, getPaymentStatus } = require('../utils/alatpay');

const router = express.Router();

const markPaymentPaid = async (paymentId, { paymentReference, transactionId, paymentMethod = 'payment_link' }) => {
  const paymentRes = await db.query(
    `UPDATE payments
     SET status = 'paid',
         paid_at = CURRENT_TIMESTAMP,
         payment_method = $1,
         alatpay_transaction_id = $2,
         payment_link_reference = COALESCE($3, payment_link_reference)
     WHERE id = $4 AND status = 'pending'
     RETURNING *`,
    [paymentMethod, transactionId || paymentReference, paymentReference, paymentId]
  );
  return paymentRes.rows[0] || null;
};

// GET /pay/:payerCode
router.get('/:payerCode', async (req, res) => {
  try {
    const { payerCode } = req.params;

    const result = await db.query(
      `SELECT m.id as member_id, m.name as resident_name, m.email, m.unit_number, m.payer_code,
              c.id as collection_id, c.title, c.amount_per_member, c.due_date,
              i.name as estate_name,
              p.id as payment_id, p.amount, p.status as payment_status,
              p.payment_link_url, p.payment_link_reference
       FROM members m
       JOIN payments p ON p.member_id = m.id
       JOIN collections c ON c.id = p.collection_id
       JOIN institutions i ON i.id = m.institution_id
       WHERE m.payer_code = $1
       ORDER BY CASE WHEN p.status = 'pending' THEN 0 ELSE 1 END, p.created_at DESC
       LIMIT 1`,
      [payerCode]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payer code not found' });
    }

    const row = result.rows[0];

    res.json({
      estate_name: row.estate_name,
      resident_name: row.resident_name,
      email: row.email,
      unit_number: row.unit_number,
      amount: row.amount || row.amount_per_member,
      due_date: row.due_date,
      title: row.title,
      payer_code: row.payer_code,
      collection_id: row.collection_id,
      member_id: row.member_id,
      payment_id: row.payment_id,
      payment_status: row.payment_status,
      payment_link_url: row.payment_link_url,
      payment_link_reference: row.payment_link_reference,
    });
  } catch (error) {
    console.error('Fetch Payer Details Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /pay/payment-link - Create ALATPay payment link and return URL
router.post('/payment-link', async (req, res) => {
  try {
    const { payer_code, email } = req.body;

    if (!payer_code) {
      return res.status(400).json({ error: 'payer_code is required' });
    }

    const result = await db.query(
      `SELECT m.id as member_id, m.name, m.email, m.payer_code,
              c.id as collection_id, c.title,
              p.id as payment_id, p.amount, p.status,
              p.payment_link_url, p.payment_link_reference, p.payment_link_id
       FROM members m
       JOIN payments p ON p.member_id = m.id AND p.status = 'pending'
       JOIN collections c ON c.id = p.collection_id
       WHERE m.payer_code = $1
       ORDER BY p.created_at DESC
       LIMIT 1`,
      [payer_code]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No pending payment found for this payer code' });
    }

    const payment = result.rows[0];
    const customerEmail = (email || payment.email || '').trim();

    if (!customerEmail) {
      return res.status(400).json({ error: 'Email is required to create a payment link' });
    }

    // Reuse an existing unused link if we already created one
    if (payment.payment_link_url && payment.payment_link_reference) {
      return res.json({
        paymentUrl: payment.payment_link_url,
        paymentReference: payment.payment_link_reference,
        paymentId: payment.payment_link_id,
        reused: true,
      });
    }

    const link = await createPaymentLink({
      email: customerEmail,
      amount: payment.amount,
      redirectUrl: `${process.env.CLIENT_URL || 'http://localhost:3000'}/pay/${payer_code}?paid=1`,
    });

    // Store link details on the pending payment
    await db.query(
      `UPDATE payments
       SET payment_link_id = $1,
           payment_link_url = $2,
           payment_link_reference = $3,
           payment_method = 'payment_link'
       WHERE id = $4`,
      [link.id, link.paymentUrl, link.paymentReference, payment.payment_id]
    );

    // Update member email if they provided one and it was missing
    if (!payment.email && customerEmail) {
      await db.query('UPDATE members SET email = $1 WHERE id = $2', [customerEmail, payment.member_id]);
    }

    res.json({
      paymentUrl: link.paymentUrl,
      paymentReference: link.paymentReference,
      paymentId: link.id,
      mock: !!link.mock,
      reused: false,
    });
  } catch (error) {
    console.error('Payment Link Create Error:', error.response?.data || error.message);
    res.status(500).json({
      error: 'Failed to create payment link',
      details: error.response?.data || error.message,
    });
  }
});

// POST /pay/payment-link/confirm - Confirm status after redirect from ALATPay
router.post('/payment-link/confirm', async (req, res) => {
  try {
    const { payer_code, payment_reference } = req.body;

    if (!payer_code) {
      return res.status(400).json({ error: 'payer_code is required' });
    }

    const result = await db.query(
      `SELECT p.*, m.payer_code
       FROM payments p
       JOIN members m ON m.id = p.member_id
       WHERE m.payer_code = $1
       ORDER BY p.created_at DESC
       LIMIT 1`,
      [payer_code]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    const payment = result.rows[0];

    if (payment.status === 'paid') {
      return res.json({ success: true, alreadyPaid: true, payment });
    }

    const reference = payment_reference || payment.payment_link_reference;
    if (!reference) {
      return res.status(400).json({ error: 'No payment reference available to confirm' });
    }

    const status = await getPaymentStatus(reference);
    const completed =
      String(status.status || '').toLowerCase() === 'completed' ||
      String(status.transactions?.status || '').toLowerCase() === 'completed';

    if (!completed) {
      return res.json({
        success: false,
        status: status.status,
        message: 'Payment not completed yet',
      });
    }

    const transactionId =
      status.transactions?.id ||
      status.transactions?.settlementId ||
      reference;

    const updated = await markPaymentPaid(payment.id, {
      paymentReference: reference,
      transactionId,
    });

    if (updated) {
      req.io.emit('payment:confirmed', {
        member_id: updated.member_id,
        collection_id: updated.collection_id,
        amount: updated.amount,
        status: 'paid',
      });
    }

    res.json({ success: true, payment: updated || payment, status });
  } catch (error) {
    console.error('Payment Link Confirm Error:', error.response?.data || error.message);
    res.status(500).json({ error: 'Failed to confirm payment', details: error.message });
  }
});

module.exports = router;
