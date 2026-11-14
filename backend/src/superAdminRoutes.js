import bcrypt from "bcryptjs";
import { Router } from "express";
import crypto from "crypto";
import { pool } from "./db.js";

const router = Router();

const secret = () =>
  process.env.SUPER_ADMIN_SECRET || "CHANGE_THIS_SECRET_BEFORE_USE";

const sign = (s) =>
  crypto.createHmac("sha256", secret()).update(s).digest("hex");

function auth(req, res, next) {
  const [payload, sig] = (
    (req.headers.authorization || "").replace(/^Bearer\s+/i, "")
  ).split(".");

  if (!payload || !sig)
    return res.status(401).json({ error: "Please log in" });

  const a = Buffer.from(sig);
  const b = Buffer.from(sign(payload));

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b))
    return res.status(401).json({ error: "Invalid session" });

  try {
    const d = JSON.parse(Buffer.from(payload, "base64url").toString());

    if (d.role !== "superadmin" || d.exp < Date.now())
      throw Error();

    next();
  } catch {
    return res.status(401).json({ error: "Session expired" });
  }
}

const slug = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

router.post("/login", (req, res) => {
  if (!process.env.SUPER_ADMIN_PASSWORD)
    return res.status(503).json({
      error: "Set SUPER_ADMIN_PASSWORD in backend .env"
    });

  if (req.body.password !== process.env.SUPER_ADMIN_PASSWORD)
    return res.status(401).json({ error: "Incorrect password" });

  const p = Buffer.from(
    JSON.stringify({
      role: "superadmin",
      exp: Date.now() + 8 * 60 * 60 * 1000
    })
  ).toString("base64url");

  res.json({ token: `${p}.${sign(p)}` });
});

// GET ALL RESTAURANTS
router.get("/restaurants", auth, async (_req, res) => {
  try {
    const q = await pool.query(`
      SELECT r.*,
      (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id=r.id)::int AS order_count
      FROM restaurants r
      ORDER BY r.id DESC
    `);

    res.json(q.rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET RESTAURANT DETAILS WITH TABLES
router.get("/restaurants/:id/details", auth, async (req, res) => {
  try {
    const restaurant = await pool.query(
      "SELECT * FROM restaurants WHERE id=$1",
      [req.params.id]
    );

    if (!restaurant.rowCount)
      return res.status(404).json({ error: "Restaurant not found" });

    const tables = await pool.query(
      `SELECT id, table_number, qr_token
       FROM dining_tables
       WHERE restaurant_id=$1
       ORDER BY table_number`,
      [req.params.id]
    );

    res.json({
      restaurant: restaurant.rows[0],
      tables: tables.rows
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET TABLE QR INFORMATION
router.get("/restaurants/:id/tables", auth, async (req, res) => {
  try {
    const q = await pool.query(
      `SELECT id, table_number, qr_token
       FROM dining_tables
       WHERE restaurant_id=$1
       ORDER BY table_number`,
      [req.params.id]
    );

    res.json(q.rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ADD RESTAURANT
router.post("/restaurants", auth, async (req, res) => {
  const {
    name,
    contact_name = "",
    email = "",
    phone = "",
    status = "pending"
  } = req.body;

  if (!name?.trim())
    return res.status(400).json({ error: "Restaurant name required" });

  if (!["pending", "active"].includes(status))
    return res.status(400).json({ error: "Invalid initial status" });

  const s = `${slug(name)}-${crypto.randomBytes(3).toString("hex")}`;

  const c = await pool.connect();

  try {
    await c.query("BEGIN");

    const r = await c.query(
      `INSERT INTO restaurants
       (name,slug,status,contact_name,email,phone)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
      [name.trim(), s, status, contact_name, email, phone]
    );

    for (let i = 1; i <= 5; i++) {
      await c.query(
        `INSERT INTO dining_tables
         (restaurant_id,table_number,qr_token)
         VALUES($1,$2,$3)`,
        [r.rows[0].id, i, `${s}-table-${i}`]
      );
    }

    await c.query("COMMIT");

    res.status(201).json(r.rows[0]);
  } catch (e) {
    await c.query("ROLLBACK");
    res.status(500).json({ error: e.message });
  } finally {
    c.release();
  }
});

// UPDATE RESTAURANT STATUS
router.patch("/restaurants/:id/status", auth, async (req, res) => {
  if (!["pending", "active", "suspended", "rejected"].includes(req.body.status))
    return res.status(400).json({ error: "Invalid status" });

  try {
    const q = await pool.query(
      "UPDATE restaurants SET status=$1 WHERE id=$2 RETURNING *",
      [req.body.status, req.params.id]
    );

    if (!q.rowCount)
      return res.status(404).json({ error: "Not found" });

    res.json(q.rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
// CREATE RESTAURANT OWNER ACCOUNT
router.post("/restaurants/:id/owner", auth, async (req, res) => {
  const { name, email, password } = req.body;

  if (!name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({
      error: "Name, email and password are required"
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      error: "Password must contain at least 8 characters"
    });
  }

  try {
    const restaurant = await pool.query(
      "SELECT id FROM restaurants WHERE id=$1",
      [req.params.id]
    );

    if (!restaurant.rowCount) {
      return res.status(404).json({
        error: "Restaurant not found"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users
       (restaurant_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'owner')
       RETURNING id, restaurant_id, name, email, role, is_active`,
      [
        restaurant.rows[0].id,
        name.trim(),
        normalizedEmail,
        passwordHash
      ]
    );

    res.status(201).json({
      message: "Owner account created successfully",
      owner: result.rows[0]
    });

  } catch (e) {
    if (e.code === "23505") {
      return res.status(409).json({
        error: "This email already has an account"
      });
    }

    console.error("Owner creation error:", e);

    res.status(500).json({
      error: "Could not create owner account"
    });
  }
});
export default router;