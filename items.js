const express = require('express');
const db = require('./db');
const router = express.Router();

function requireAuth(req, res, next) {
  const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const jwt = require('jsonwebtoken');
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'changeme');
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

router.get('/Get-items', requireAuth, requireAdmin, async (req, res) => {
  const { status } = req.query; 
  try {
    let query = 'SELECT id, code, name, price, unit, status, notes, created_by, updated_at FROM items';
    let params = [];
    
    if (status && ['active', 'paused', 'deleted'].includes(status)) {
      query += ' WHERE status = $1';
      params.push(status);
    }
    
    query += ' ORDER BY code ASC';
    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/items/:id', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await db.query(
      'SELECT id, code, name, price, unit, status, notes, created_by, updated_at FROM items WHERE id = $1',
      [id]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json(rows[0]);  
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/items', requireAuth, requireAdmin, async (req, res) => {
  const { code, name, price, unit, notes } = req.body;
    if (!code || !name || price === undefined || price === null) {
    return res.status(400).json({ error: 'Code, name, and price are required' });
  } 
  if (isNaN(price) || Number(price) < 0) {
    return res.status(400).json({ error: 'Price must be a positive number' });
  }
  try {
    const { rows } = await db.query(
      `INSERT INTO items (code, name, price, unit, status, notes, created_by, updated_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW()) 
       RETURNING id, code, name, price, unit, status, notes, created_by, updated_at`,
      [code.trim(), name.trim(), price, unit || null, 'active', notes || null, req.user.id]
    ); 
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') { 
      res.status(400).json({ error: 'Item code already exists' });
    } else {
      res.status(500).json({ error: err.message });
    }
  }
});

router.put('/items/:id', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { code, name, price, unit, notes } = req.body;
  if (!code || !name || price === undefined || price === null) {
    return res.status(400).json({ error: 'Code, name, and price are required' });
  }
  if (isNaN(price) || Number(price) < 0) {
    return res.status(400).json({ error: 'Price must be a positive number' });
  }
  try {
    const { rows } = await db.query(
      `UPDATE items 
       SET code = $1, name = $2, price = $3, unit = $4, notes = $5, updated_at = NOW()
       WHERE id = $6
       RETURNING id, code, name, price, unit, status, notes, created_by, updated_at`,
      [code.trim(), name.trim(), price, unit || null, notes || null, id]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') { 
      res.status(400).json({ error: 'Item code already exists' });
    } else {
      res.status(500).json({ error: err.message });
    }
  }
});

router.patch('/items/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  if (!status || !['active', 'paused', 'deleted'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status. Must be: active, paused, or deleted' });
  }
  try {
    const { rows } = await db.query(
      `UPDATE items 
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, code, name, price, unit, status, notes, created_by, updated_at`,
      [status, id]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/items/:id', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const { rows: billCheck } = await db.query(
      'SELECT COUNT(*) as count FROM bill_lines WHERE item_id = $1',
      [id]
    );
    if (parseInt(billCheck[0].count) > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete item that has been used in bills. Consider changing status to "deleted" instead.' 
      });
    }
    const { rowCount } = await db.query('DELETE FROM items WHERE id = $1', [id]);
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json({ message: 'Item deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;