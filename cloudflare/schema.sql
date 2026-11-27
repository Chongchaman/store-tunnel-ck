-- Cloudflare D1 Schema for STORE TUNNEL CK
-- Mirrors Google Sheets tabs: Users, Items, Transactions, Settings

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT DEFAULT '',
  role TEXT DEFAULT 'Worker',
  phone TEXT DEFAULT '',
  active TEXT DEFAULT 'TRUE',
  token TEXT DEFAULT '',
  token_expiry TEXT DEFAULT '',
  created_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS items (
  item_code TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  unit TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  barcode_value TEXT DEFAULT '',
  qty REAL DEFAULT 0,
  status TEXT DEFAULT '',
  supplier_company TEXT DEFAULT '',
  supplier_contact TEXT DEFAULT '',
  rent_date TEXT DEFAULT '',
  due_date TEXT DEFAULT '',
  rate_per_day REAL DEFAULT 0,
  asset_code TEXT DEFAULT '',
  cost REAL DEFAULT 0,
  price_per_unit REAL DEFAULT 0,
  reorder_point REAL DEFAULT 0,
  tank_code TEXT DEFAULT '',
  gas_type TEXT DEFAULT '',
  size TEXT DEFAULT '',
  level TEXT DEFAULT '',
  owner_company TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT '',
  updated_at TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_items_category ON items(category);
CREATE INDEX IF NOT EXISTS idx_items_barcode ON items(barcode_value);

CREATE TABLE IF NOT EXISTS transactions (
  tx_id TEXT PRIMARY KEY,
  datetime TEXT NOT NULL,
  item_code TEXT NOT NULL,
  item_category TEXT DEFAULT '',
  action TEXT NOT NULL,
  qty_before REAL DEFAULT 0,
  qty_change REAL DEFAULT 0,
  qty_after REAL DEFAULT 0,
  by_user TEXT DEFAULT '',
  for_whom TEXT DEFAULT '',
  job_ref TEXT DEFAULT '',
  notes TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_tx_datetime ON transactions(datetime DESC);
CREATE INDEX IF NOT EXISTS idx_tx_item_code ON transactions(item_code);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT DEFAULT ''
);
