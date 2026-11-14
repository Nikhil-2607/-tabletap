import { pool } from "./db.js";
await pool.query(`
CREATE TABLE IF NOT EXISTS restaurants (
 id SERIAL PRIMARY KEY, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL,
 status TEXT NOT NULL DEFAULT 'active', contact_name TEXT DEFAULT '',
 email TEXT DEFAULT '', phone TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS contact_name TEXT DEFAULT '';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
CREATE TABLE IF NOT EXISTS dining_tables (id SERIAL PRIMARY KEY, restaurant_id INTEGER REFERENCES restaurants(id) ON DELETE CASCADE, table_number INTEGER NOT NULL, qr_token TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS menu_items (id SERIAL PRIMARY KEY, restaurant_id INTEGER REFERENCES restaurants(id) ON DELETE CASCADE, name TEXT NOT NULL, description TEXT DEFAULT '', price NUMERIC(10,2) NOT NULL, category TEXT DEFAULT 'Main', available BOOLEAN DEFAULT TRUE);
CREATE TABLE IF NOT EXISTS orders (id SERIAL PRIMARY KEY, restaurant_id INTEGER REFERENCES restaurants(id), table_id INTEGER REFERENCES dining_tables(id), customer_name TEXT NOT NULL, items JSONB NOT NULL, total NUMERIC(10,2) NOT NULL, tip NUMERIC(10,2) DEFAULT 0, status TEXT DEFAULT 'placed', created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS reviews (id SERIAL PRIMARY KEY, restaurant_id INTEGER REFERENCES restaurants(id), customer_name TEXT, rating INTEGER CHECK (rating BETWEEN 1 AND 5), comment TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  restaurant_id INTEGER NOT NULL
    REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner'
    CHECK (role IN ('owner', 'manager', 'staff')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW());
`);
console.log("Database tables and multi-restaurant status fields are ready.");
await pool.end();
