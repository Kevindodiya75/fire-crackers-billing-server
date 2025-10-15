// Script to create a default admin user if none exists
const db = require('./db');
const bcrypt = require('bcrypt');

async function createDefaultAdmin() {
  const { rows } = await db.query("SELECT COUNT(*) FROM users WHERE role = 'admin'");
  if (Number(rows[0].count) === 0) {
    const hash = await bcrypt.hash('admin123', 10);
    await db.query(
      'INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3)',
      ['admin', hash, 'admin']
    );
    console.log('Default admin user created: username=admin password=admin123');
  } else {
    console.log('Admin user already exists.');
  }
}

if (require.main === module) {
  createDefaultAdmin().catch(e => { console.error(e); process.exit(1); });
} else {
  createDefaultAdmin();
}
