const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');

const router = express.Router();

// --- Collector (institution) auth ---

router.post('/register', async (req, res) => {
  try {
    const { name, type, admin_email, admin_phone, password } = req.body;

    const existing = await db.query('SELECT id FROM institutions WHERE admin_email = $1', [admin_email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Institution with this email already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const result = await db.query(
      'INSERT INTO institutions (name, type, admin_email, admin_phone, password_hash) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, type, admin_email',
      [name, type, admin_email, admin_phone, password_hash]
    );

    const user = { ...result.rows[0], role: 'collector' };
    const token = jwt.sign({ id: user.id, role: 'collector' }, process.env.JWT_SECRET, { expiresIn: '24h' });

    res.status(201).json({ user, token });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { admin_email, password } = req.body;

    const result = await db.query('SELECT * FROM institutions WHERE admin_email = $1', [admin_email]);
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const row = result.rows[0];
    const validPassword = await bcrypt.compare(password, row.password_hash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const user = { id: row.id, name: row.name, type: row.type, admin_email: row.admin_email, role: 'collector' };
    const token = jwt.sign({ id: user.id, role: 'collector' }, process.env.JWT_SECRET, { expiresIn: '24h' });

    res.json({ user, token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Member auth ---

router.post('/member/register', async (req, res) => {
  try {
    const { name, email, phone, unit_number, password } = req.body;

    const existing = await db.query('SELECT id FROM member_accounts WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const result = await db.query(
      `INSERT INTO member_accounts (name, email, phone, unit_number, password_hash)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, phone, unit_number`,
      [name, email, phone, unit_number, password_hash]
    );

    const user = { ...result.rows[0], role: 'member' };
    const token = jwt.sign({ id: user.id, role: 'member' }, process.env.JWT_SECRET, { expiresIn: '24h' });

    res.status(201).json({ user, token });
  } catch (error) {
    console.error('Member registration error:', error);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

router.post('/member/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const result = await db.query('SELECT * FROM member_accounts WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const row = result.rows[0];
    const validPassword = await bcrypt.compare(password, row.password_hash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const user = {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      unit_number: row.unit_number,
      role: 'member',
    };
    const token = jwt.sign({ id: user.id, role: 'member' }, process.env.JWT_SECRET, { expiresIn: '24h' });

    res.json({ user, token });
  } catch (error) {
    console.error('Member login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
