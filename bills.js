// Bills API routes
const express = require('express');
const db = require('./db');
const router = express.Router();

// Middleware to require authentication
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

// POST /api/bills - create a new bill
router.post('/bills', requireAuth, async (req, res) => {
  const { lines, discount_pct, notes } = req.body;
  if (!Array.isArray(lines) || !lines.length) return res.status(400).json({ error: 'No bill lines' });
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    // Validate items and calculate totals
    let grand_total = 0;
    const billLines = [];
    for (const line of lines) {
      const { item_code, qty, price } = line;
      const { rows } = await client.query('SELECT * FROM items WHERE code = $1 AND status = $2', [item_code, 'active']);
      const item = rows[0];
      if (!item) throw new Error(`Item not found or inactive: ${item_code}`);
      const line_total = Number(qty) * Number(price);
      grand_total += line_total;
      billLines.push({
        item_id: item.id,
        item_code: item.code,
        item_name: item.name,
        qty,
        price,
        line_total
      });
    }
    const discount = Number(discount_pct) || 0;
    const final_total = grand_total * (1 - discount / 100);
    // Insert bill
    const billRes = await client.query(
      'INSERT INTO bills (created_by, discount_pct, grand_total, final_total, notes) VALUES ($1, $2, $3, $4, $5) RETURNING id, bill_no, created_at',
      [req.user.id, discount, grand_total, final_total, notes || null]
    );
    const bill_id = billRes.rows[0].id;
    // Insert bill lines
    for (const bl of billLines) {
      await client.query(
        'INSERT INTO bill_lines (bill_id, item_id, item_code, item_name, qty, price, line_total) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [bill_id, bl.item_id, bl.item_code, bl.item_name, bl.qty, bl.price, bl.line_total]
      );
    }
    await client.query('COMMIT');
    // Return bill info and lines
    res.json({
      bill_no: billRes.rows[0].bill_no,
      created_at: billRes.rows[0].created_at,
      discount_pct: discount,
      grand_total,
      final_total,
      lines: billLines
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

// GET /api/items?filter=active - get all active items
router.get('/items', requireAuth, async (req, res) => {
  const { filter } = req.query;
  console.log('GET /api/items, user:', req.user);
  if (filter !== 'active') return res.status(400).json({ error: 'Invalid filter' });
  try {
    const { rows } = await db.query('SELECT id, code, name, price FROM items WHERE status = $1', ['active']);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// GET /api/bills/:id - get bill by id (for reprint)
router.get('/bills/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { rows: bills } = await db.query('SELECT * FROM bills WHERE id = $1', [id]);
  if (!bills.length) return res.status(404).json({ error: 'Bill not found' });
  const bill = bills[0];
  const { rows: lines } = await db.query('SELECT * FROM bill_lines WHERE bill_id = $1', [id]);
  res.json({ ...bill, lines });
});

module.exports = router;
