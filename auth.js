// Authentication and user management logic
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('./db');
const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'changeme';
const JWT_TTL = '24h';

// Middleware to check authentication
function requireAuth(req, res, next) {
  const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    console.log('Verifying token:', token);
    req.user = jwt.verify(token, JWT_SECRET);
    console.log('User from token:', req.user);
    next();
  } catch (err) {
    console.error('JWT verification error:', err.message);
    res.status(401).json({ error: 'Invalid token' });
  }
}

// Middleware to check admin
function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  next();
}

// POST /api/login
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  console.log('Login attempt:', { username, password: '***' });
  
  try {
    const { rows } = await db.query('SELECT * FROM users WHERE username = $1 AND active = TRUE', [username]);
    const user = rows[0];
    
    if (!user) {
      console.log('User not found or inactive:', username);
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    console.log('User found:', user.username, 'Role:', user.role);
    const ok = await bcrypt.compare(password, user.password_hash);
    console.log('Bcrypt compare result:', ok);
    
    if (!ok) {
      console.log('Password mismatch for user:', username);
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Update last_login
    await db.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);
    
    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: JWT_TTL });
    
    res.cookie('token', token, { 
      httpOnly: true, 
      maxAge: 24 * 3600000, // 24 hours
      sameSite: 'lax'
    });
    
    console.log('Login successful for:', username, 'Role:', user.role);
    res.json({ token, role: user.role });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

// GET /api/users (admin only)
router.get('/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { rows } = await db.query('SELECT id, username, role, active, created_at, last_login FROM users ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/users (admin only)
router.post('/users', requireAuth, requireAdmin, async (req, res) => {
  const { username, password, role } = req.body;
  
  if (!username || !password || !role) {
    return res.status(400).json({ error: 'Username, password, and role are required' });
  }
  
  if (!['admin', 'biller'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  
  try {
    // Check if username already exists
    const { rows: existing } = await db.query('SELECT id FROM users WHERE username = $1', [username]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    
    // Enforce max 2 admins, max 10 users
    const { rows: admins } = await db.query("SELECT COUNT(*) FROM users WHERE role = 'admin'");
    const { rows: users } = await db.query('SELECT COUNT(*) FROM users');
    
    if (role === 'admin' && Number(admins[0].count) >= 2) {
      return res.status(400).json({ error: 'Max 2 admins allowed' });
    }
    
    if (Number(users[0].count) >= 10) {
      return res.status(400).json({ error: 'Max 10 users allowed' });
    }
    
    const hash = await bcrypt.hash(password, 10);
    await db.query('INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3)', [username, hash, role]);
    
    console.log('User created:', username, 'Role:', role);
    res.json({ ok: true, message: 'User created successfully' });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/users/:id (admin only)
router.put('/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const { password, role, active } = req.body;
  const fields = [];
  const values = [];
  let idx = 1;
  
  if (password) {
    fields.push(`password_hash = $${idx++}`);
    values.push(await bcrypt.hash(password, 10));
  }
  
  if (role) {
    if (!['admin', 'biller'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    fields.push(`role = $${idx++}`);
    values.push(role);
  }
  
  if (active !== undefined) {
    fields.push(`active = $${idx++}`);
    values.push(active);
  }
  
  if (!fields.length) {
    return res.status(400).json({ error: 'No changes provided' });
  }
  
  try {
    values.push(req.params.id);
    await db.query(`UPDATE users SET ${fields.join(', ')} WHERE id = $${idx}`, values);
    
    console.log('User updated:', req.params.id);
    res.json({ ok: true, message: 'User updated successfully' });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;