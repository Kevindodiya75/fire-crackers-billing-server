-- Sequence for atomic bill numbers
CREATE SEQUENCE IF NOT EXISTS bill_no_seq START 1001;

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','biller')),
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT now(),
  last_login TIMESTAMP
);

-- Items table
CREATE TABLE IF NOT EXISTS items (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  price NUMERIC(12,2) NOT NULL,
  unit TEXT,
  status TEXT NOT NULL CHECK (status IN ('active','paused','deleted')) DEFAULT 'active',
  notes TEXT,
  created_by INTEGER REFERENCES users(id),
  updated_at TIMESTAMP
);

-- Bills table
CREATE TABLE IF NOT EXISTS bills (
  id BIGSERIAL PRIMARY KEY,
  bill_no BIGINT UNIQUE NOT NULL DEFAULT nextval('bill_no_seq'),
  created_by INTEGER REFERENCES users(id) NOT NULL,
  created_at TIMESTAMP DEFAULT now(),
  discount_pct NUMERIC(5,2) DEFAULT 0,
  grand_total NUMERIC(12,2) NOT NULL,
  final_total NUMERIC(12,2) NOT NULL,
  notes TEXT
);

-- Bill lines table
CREATE TABLE IF NOT EXISTS bill_lines (
  id SERIAL PRIMARY KEY,
  bill_id BIGINT REFERENCES bills(id) ON DELETE CASCADE,
  item_id INTEGER REFERENCES items(id),
  item_code TEXT NOT NULL,
  item_name TEXT NOT NULL,
  qty NUMERIC(10,3) NOT NULL,
  price NUMERIC(12,2) NOT NULL,
  line_total NUMERIC(12,2) NOT NULL
);

-- Company info table
CREATE TABLE IF NOT EXISTS company_info (
  id SMALLINT PRIMARY KEY DEFAULT 1,
  name TEXT,
  address TEXT,
  contact TEXT,
  gst_id TEXT,
  terms TEXT
);

-- Audit logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT now()
);

psql -U postgres -d firecrackers -f .\server\schema.sql