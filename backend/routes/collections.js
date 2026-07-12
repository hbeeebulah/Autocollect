const express = require('express');
const db = require('../db');
const { authenticateToken, requireCollector } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireCollector);

// GET /collections/member-lookup?email= - Find registered member by email
router.get('/member-lookup', async (req, res) => {
  try {
    const { email } = req.query;
    if (!email) {
      return res.status(400).json({ error: 'email query parameter is required' });
    }

    const result = await db.query(
      `SELECT id, name, email, phone, unit_number FROM member_accounts WHERE email = $1`,
      [email.trim().toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No member account found with this email. Ask them to register first.' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Member lookup error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /collections - Create a new collection
router.post('/', async (req, res) => {
  try {
    const { title, amount_per_member, due_date } = req.body;
    const institution_id = req.user.id;

    const result = await db.query(
      `INSERT INTO collections (institution_id, title, amount_per_member, due_date)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [institution_id, title, amount_per_member, due_date]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating collection:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /collections - List all collections for logged in institution
router.get('/', async (req, res) => {
  try {
    const institution_id = req.user.id;
    const result = await db.query(
      `SELECT c.*, 
       (SELECT COUNT(*) FROM payments p WHERE p.collection_id = c.id AND p.status = 'paid') as paid_count,
       (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p.collection_id = c.id AND p.status = 'paid') as total_collected
       FROM collections c 
       WHERE c.institution_id = $1
       ORDER BY c.created_at DESC`,
      [institution_id]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching collections:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /collections/:id - Get one collection with member status
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const institution_id = req.user.id;

    const collectionResult = await db.query(
      'SELECT * FROM collections WHERE id = $1 AND institution_id = $2',
      [id, institution_id]
    );

    if (collectionResult.rows.length === 0) {
      return res.status(404).json({ error: 'Collection not found' });
    }

    const collection = collectionResult.rows[0];

    const membersResult = await db.query(
      `SELECT m.id, ma.name, ma.email, ma.unit_number, m.payer_code,
              p.id AS payment_id, p.amount, p.status, p.paid_at, p.payment_method,
              p.alatpay_transaction_id, p.payment_link_reference
       FROM members m
       JOIN member_accounts ma ON ma.id = m.member_account_id
       LEFT JOIN payments p ON p.member_id = m.id AND p.collection_id = $1
       WHERE m.institution_id = $2
       ORDER BY ma.name ASC`,
      [id, institution_id]
    );

    res.json({
      ...collection,
      members: membersResult.rows,
    });
  } catch (error) {
    console.error('Error fetching collection:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /collections/:id/members - Add registered members by email
router.post('/:id/members', async (req, res) => {
  try {
    const { id } = req.params;
    const institution_id = req.user.id;
    const { emails } = req.body; // Array of member account emails

    if (!Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({ error: 'emails array is required' });
    }

    const collRes = await db.query(
      'SELECT title, amount_per_member FROM collections WHERE id = $1 AND institution_id = $2',
      [id, institution_id]
    );
    if (collRes.rows.length === 0) {
      return res.status(404).json({ error: 'Collection not found' });
    }
    const amount = collRes.rows[0].amount_per_member;

    const countRes = await db.query(
      'SELECT COUNT(*) FROM members WHERE institution_id = $1',
      [institution_id]
    );
    let currentCount = parseInt(countRes.rows[0].count, 10);

    const added = [];
    const skipped = [];

    for (const rawEmail of emails) {
      const email = rawEmail.trim().toLowerCase();

      const accountRes = await db.query(
        'SELECT id, name, email, phone, unit_number FROM member_accounts WHERE email = $1',
        [email]
      );

      if (accountRes.rows.length === 0) {
        skipped.push({ email, reason: 'Not registered — ask member to create an account first' });
        continue;
      }

      const account = accountRes.rows[0];

      // Ensure member is in collector group
      let memberRow = await db.query(
        'SELECT id, payer_code FROM members WHERE institution_id = $1 AND member_account_id = $2',
        [institution_id, account.id]
      );

      let member_id;
      let payer_code;

      if (memberRow.rows.length === 0) {
        currentCount++;
        payer_code = `EST-${currentCount.toString().padStart(3, '0')}`;
        const memRes = await db.query(
          'INSERT INTO members (institution_id, member_account_id, payer_code) VALUES ($1, $2, $3) RETURNING id, payer_code',
          [institution_id, account.id, payer_code]
        );
        member_id = memRes.rows[0].id;
        payer_code = memRes.rows[0].payer_code;
      } else {
        member_id = memberRow.rows[0].id;
        payer_code = memberRow.rows[0].payer_code;
      }

      // Add to collection if not already assigned
      const existingPayment = await db.query(
        'SELECT id, status FROM payments WHERE collection_id = $1 AND member_id = $2',
        [id, member_id]
      );

      if (existingPayment.rows.length > 0) {
        skipped.push({ email, reason: 'Already assigned to this collection' });
        continue;
      }

      await db.query(
        'INSERT INTO payments (collection_id, member_id, amount, status) VALUES ($1, $2, $3, $4)',
        [id, member_id, amount, 'pending']
      );

      const message = `Dear ${account.name}, you have been added to "${collRes.rows[0].title}" (₦${amount}). Log in to your member portal to pay. Due date applies.`;

      let smsResult = { message_id: 'sms_skipped' };
      if (account.phone) {
        try {
          const { sendTermiiSMS } = require('../utils/termii');
          smsResult = await sendTermiiSMS(account.phone, message);
        } catch (smsError) {
          console.error('SMS send failed:', smsError.message);
          smsResult = { message_id: 'sms_failed_' + Date.now() };
        }
      }

      await db.query(
        'INSERT INTO notifications (member_id, collection_id, phone, message, termii_message_id) VALUES ($1, $2, $3, $4, $5)',
        [member_id, id, account.phone || '', message, smsResult.message_id]
      );

      added.push({ name: account.name, email: account.email, payer_code });
    }

    res.status(201).json({ added, skipped });
  } catch (error) {
    console.error('Error adding members:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
