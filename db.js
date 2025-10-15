const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://neondb_owner:npg_7NrkVagS5MOY@ep-still-term-a1hc6ryz-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};

