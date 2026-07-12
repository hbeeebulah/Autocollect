const express = require('express');
const db = require('../db');
const { createVirtualAccount, getTransactionStatus, generateOrderId } = require('../utils/alatpay');
const { authenticateToken, requireMember } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireMember);

const isPaidStatus = (status) => {
  const s = String(status || '').toLowerCase();
  return ['completed', 'success', 'successful', 'paid'].includes(s);
};

const markPaymentPaid = async (paymentId, { transactionId, orderId, narration }) => {
  const paymentRes = await db.query(
    `UPDATE payments
     SET status = 'paid',
         paid_at = CURRENT_TIMESTAMP,
         payment_method = 'bank_transfer',
         alatpay_transaction_id = $1,
         payment_link_reference = COALESCE($2, payment_link_reference),
         narration = COALESCE($3, narration)
     WHERE id = $4 AND status = 'pending'
     RETURNING *`,
    [transactionId, orderId, narration, paymentId]
  );
  return paymentRes.rows[0] || null;
};

// GET /member/payments
router.get('/payments', async (req, res) => {
  try {
    const memberAccountId = req.user.id;

    const result = await db.query(
      `SELECT p.id AS payment_id, p.amount, p.status, p.paid_at, p.payment_method,
              p.alatpay_transaction_id, p.payment_link_reference AS order_id,
              p.virtual_account_number, p.virtual_bank_name, p.virtual_bank_code,
              p.virtual_account_expires_at,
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

// POST /member/payments/:paymentId/pay - Generate bank transfer virtual account
router.post('/payments/:paymentId/pay', async (req, res) => {
  try {
    const { paymentId } = req.params;
    const memberAccountId = req.user.id;

    const result = await db.query(
      `SELECT p.id AS payment_id, p.amount, p.status,
              p.alatpay_transaction_id, p.payment_link_reference,
              p.virtual_account_number, p.virtual_bank_name, p.virtual_bank_code,
              p.virtual_account_expires_at,
              ma.email, ma.name, ma.phone,
              c.title,
              i.name AS institution_name,
              m.payer_code
       FROM payments p
       JOIN members m ON m.id = p.member_id
       JOIN member_accounts ma ON ma.id = m.member_account_id
       JOIN collections c ON c.id = p.collection_id
       JOIN institutions i ON i.id = m.institution_id
       WHERE p.id = $1 AND ma.id = $2 AND p.status = 'pending'`,
      [paymentId, memberAccountId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pending payment not found' });
    }

    const payment = result.rows[0];

    // Reuse existing virtual account if still valid
    if (payment.virtual_account_number && payment.alatpay_transaction_id) {
      const expired = payment.virtual_account_expires_at
        && new Date(payment.virtual_account_expires_at) < new Date();
      if (!expired) {
        return res.json({
          transactionId: payment.alatpay_transaction_id,
          orderId: payment.payment_link_reference,
          virtualAccountNumber: payment.virtual_account_number,
          virtualBankName: payment.virtual_bank_name,
          virtualBankCode: payment.virtual_bank_code,
          amount: payment.amount,
          expiredAt: payment.virtual_account_expires_at,
          payerCode: payment.payer_code,
          description: payment.title,
          institutionName: payment.institution_name,
          reused: true,
        });
      }
    }

    const orderId = generateOrderId(paymentId);

    const account = await createVirtualAccount({
      email: payment.email,
      phone: payment.phone,
      name: payment.name,
      amount: payment.amount,
      orderId,
      description: `${payment.title} - ${payment.payer_code}`,
      businessName: payment.institution_name,
      payerCode: payment.payer_code,
    });

    await db.query(
      `UPDATE payments
       SET alatpay_transaction_id = $1,
           payment_link_reference = $2,
           virtual_account_number = $3,
           virtual_bank_code = $4,
           virtual_bank_name = $5,
           virtual_account_expires_at = $6,
           payment_method = 'bank_transfer'
       WHERE id = $7`,
      [
        account.transactionId,
        account.orderId,
        account.virtualAccountNumber,
        account.virtualBankCode,
        account.virtualBankName,
        account.expiredAt || null,
        paymentId,
      ]
    );

    res.json({
      transactionId: account.transactionId,
      orderId: account.orderId,
      virtualAccountNumber: account.virtualAccountNumber,
      virtualBankName: account.virtualBankName,
      virtualBankCode: account.virtualBankCode,
      amount: account.amount,
      expiredAt: account.expiredAt,
      payerCode: payment.payer_code,
      description: payment.title,
      institutionName: payment.institution_name,
      reused: false,
    });
  } catch (error) {
    console.error('Member pay error:', error.message);
    res.status(500).json({
      error: 'Failed to generate bank transfer account',
      details: error.message,
    });
  }
});

// POST /member/payments/:paymentId/confirm - Check if transfer was received
router.post('/payments/:paymentId/confirm', async (req, res) => {
  try {
    const { paymentId } = req.params;
    const memberAccountId = req.user.id;

    const result = await db.query(
      `SELECT p.*, m.payer_code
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

    const transactionId = payment.alatpay_transaction_id;
    if (!transactionId) {
      return res.status(400).json({ error: 'Generate a virtual account first by clicking Pay Now' });
    }

    const status = await getTransactionStatus(transactionId);
    const completed = isPaidStatus(status.status) || isPaidStatus(status.transactionStatus);

    if (!completed) {
      return res.json({
        success: false,
        status: status.status || status.transactionStatus,
        message: 'Transfer not received yet. Please complete the bank transfer and try again.',
      });
    }

    const updated = await markPaymentPaid(payment.id, {
      transactionId,
      orderId: payment.payment_link_reference,
      narration: `Bank transfer - ${payment.payer_code}`,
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
