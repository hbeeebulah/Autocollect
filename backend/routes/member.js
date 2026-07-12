const express = require('express');
const db = require('../db');
const { createPaymentLink, getPaymentStatus } = require('../utils/alatpay');
const { authenticateToken, requireMember } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireMember);

const markPaymentPaid = async (paymentId, { paymentReference, transactionId }) => {
  const paymentRes = await db.query(
    `UPDATE payments
     SET status = 'paid',
         paid_at = CURRENT_TIMESTAMP,
         payment_method = 'payment_link',
         alatpay_transaction_id = $1,
         payment_link_reference = COALESCE($2, payment_link_reference)
     WHERE id = $3 AND status = 'pending'
     RETURNING *`,
    [transactionId || paymentReference, paymentReference, paymentId]
  );
  return paymentRes.rows[0] || null;
};

// GET /member/payments - All collections assigned to this member
router.get('/payments', async (req, res) => {
  try {
    const memberAccountId = req.user.id;

    const result = await db.query(
      `SELECT p.id AS payment_id, p.amount, p.status, p.paid_at, p.payment_method,
              p.payment_link_url, p.payment_link_reference,
              c.id AS collection_id, c.title, c.due_date, c.amount_per_member,
              i.id AS institution_id, i.name AS institution_name, i.type AS institution_type,
              m.payer_code
       FROM payments p
       JOIN members m ON m.id = p.member_id
       JOIN member_accounts ma ON ma.id = m.member_account_id
       JOIN collections c ON c.id = p.collection_id
       JOIN institutions i ON i.id = m.institution_id
       WHERE ma.id = $1
       ORDER BY
         CASE WHEN p.status = 'pending' THEN 0 ELSE 1 END,
         c.due_date ASC`,
      [memberAccountId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Member payments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /member/payments/:paymentId/pay - Create ALATPay payment link
router.post('/payments/:paymentId/pay', async (req, res) => {
  try {
    const { paymentId } = req.params;
    const memberAccountId = req.user.id;

    const result = await db.query(
      `SELECT p.id AS payment_id, p.amount, p.status,
              p.payment_link_url, p.payment_link_reference, p.payment_link_id,
              ma.email, ma.name
       FROM payments p
       JOIN members m ON m.id = p.member_id
       JOIN member_accounts ma ON ma.id = m.member_account_id
       WHERE p.id = $1 AND ma.id = $2 AND p.status = 'pending'`,
      [paymentId, memberAccountId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pending payment not found' });
    }

    const payment = result.rows[0];

    if (payment.payment_link_url && payment.payment_link_reference) {
      return res.json({
        paymentUrl: payment.payment_link_url,
        paymentReference: payment.payment_link_reference,
        paymentId: payment.payment_link_id,
        reused: true,
      });
    }

    const redirectUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/member/dashboard?paid=1&paymentId=${paymentId}`;

    const link = await createPaymentLink({
      email: payment.email,
      amount: payment.amount,
      redirectUrl,
    });

    await db.query(
      `UPDATE payments
       SET payment_link_id = $1,
           payment_link_url = $2,
           payment_link_reference = $3,
           payment_method = 'payment_link'
       WHERE id = $4`,
      [link.id, link.paymentUrl, link.paymentReference, paymentId]
    );

    res.json({
      paymentUrl: link.paymentUrl,
      paymentReference: link.paymentReference,
      paymentId: link.id,
      mock: !!link.mock,
      reused: false,
    });
  } catch (error) {
    console.error('Member pay error:', error.response?.data || error.message);
    res.status(500).json({
      error: 'Failed to create payment link',
      details: error.response?.data || error.message,
    });
  }
});

// POST /member/payments/:paymentId/confirm - Confirm after ALATPay redirect
router.post('/payments/:paymentId/confirm', async (req, res) => {
  try {
    const { paymentId } = req.params;
    const memberAccountId = req.user.id;

    const result = await db.query(
      `SELECT p.*
       FROM payments p
       JOIN members m ON m.id = p.member_id
       WHERE p.id = $1 AND m.member_account_id = $2`,
      [paymentId, memberAccountId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    const payment = result.rows[0];

    if (payment.status === 'paid') {
      return res.json({ success: true, alreadyPaid: true, payment });
    }

    const reference = payment.payment_link_reference;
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
    console.error('Member confirm error:', error.message);
    res.status(500).json({ error: 'Failed to confirm payment', details: error.message });
  }
});

module.exports = router;
