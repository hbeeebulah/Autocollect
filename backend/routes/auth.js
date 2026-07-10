const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');

const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { name, type, admin_email, admin_phone, password } = req.body;
    
    // Check if user exists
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

    const user = result.rows[0];
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '24h' });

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

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '24h' });

    res.json({ 
      user: { id: user.id, name: user.name, type: user.type, admin_email: user.admin_email }, 
      token 
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
