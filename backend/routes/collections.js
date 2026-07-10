const express = require('express');
const db = require('../db');
const authenticateToken = require('../middleware/authMiddleware');
const { createStaticWallet } = require('../utils/alatpay');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// POST /collections - Create a new collection
router.post('/', async (req, res) => {
  try {
    const { title, amount_per_member, due_date } = req.body;
    const institution_id = req.user.id;

    // Call ALATPay Static Wallet API (mocked)
    const wallet = await createStaticWallet(title, amount_per_member);

    // Store in DB
    const result = await db.query(
      `INSERT INTO collections 
      (institution_id, title, amount_per_member, due_date, static_wallet_id, static_wallet_account_number, static_wallet_bank_name) 
      VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        institution_id, title, amount_per_member, due_date, 
        wallet.static_wallet_id, wallet.static_wallet_account_number, wallet.static_wallet_bank_name
      ]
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
    // We also need totals (paid count, total collected). We'll add a simple query for now.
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

    // Get members and their payment status for this collection
    const membersResult = await db.query(
      `SELECT m.id, m.name, m.unit_number, m.payer_code, p.amount, p.status, p.paid_at, p.payment_method, p.alatpay_transaction_id
       FROM members m
       LEFT JOIN payments p ON m.id = p.member_id AND p.collection_id = $1
       WHERE m.institution_id = $2`,
      [id, institution_id]
    );

    res.json({
      ...collection,
      members: membersResult.rows
    });
  } catch (error) {
    console.error('Error fetching collection:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /collections/:id/members - Add members
router.post('/:id/members', async (req, res) => {
  try {
    const { id } = req.params;
    const institution_id = req.user.id;
    const members = req.body; // Array of {name, email, phone, unit_number}

    // Verify collection belongs to institution
    const collRes = await db.query('SELECT title, amount_per_member FROM collections WHERE id = $1 AND institution_id = $2', [id, institution_id]);
    if (collRes.rows.length === 0) {
      return res.status(404).json({ error: 'Collection not found' });
    }
    const amount = collRes.rows[0].amount_per_member;

    // Generate payer codes (EST-001 format)
    const countRes = await db.query('SELECT COUNT(*) FROM members WHERE institution_id = $1', [institution_id]);
    let currentCount = parseInt(countRes.rows[0].count, 10);

    const newMembers = [];
    for (const member of members) {
      currentCount++;
      const payer_code = `EST-${currentCount.toString().padStart(3, '0')}`;
      
      const memRes = await db.query(
        'INSERT INTO members (institution_id, name, email, phone, unit_number, payer_code) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
        [institution_id, member.name, member.email, member.phone, member.unit_number, payer_code]
      );
      
      const member_id = memRes.rows[0].id;
      
      // Create pending payment
      await db.query(
        'INSERT INTO payments (collection_id, member_id, amount, status) VALUES ($1, $2, $3, $4)',
        [id, member_id, amount, 'pending']
      );

      // Real Termii SMS sending with fallback
      const paymentLink = `${process.env.CLIENT_URL || 'http://localhost:3000'}/pay/${payer_code}`;
      const message = `Dear ${member.name}, please pay your ${collRes.rows[0].title || 'collection'} of N${amount}. Pay here: ${paymentLink} Your payer code is ${payer_code}.`;
      
      const { sendTermiiSMS } = require('../utils/termii');
      const smsResult = await sendTermiiSMS(member.phone, message);

      await db.query(
        'INSERT INTO notifications (member_id, collection_id, phone, message, termii_message_id) VALUES ($1, $2, $3, $4, $5)',
        [member_id, id, member.phone, message, smsResult.message_id]
      );

      newMembers.push({ ...member, id: member_id, payer_code });
    }

    res.status(201).json(newMembers);
  } catch (error) {
    console.error('Error adding members:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
