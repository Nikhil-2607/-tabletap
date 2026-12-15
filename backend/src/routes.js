import { upload } from "./upload.js";
import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Razorpay from "razorpay";
import { pool } from "./db.js";

const router = Router();
// VERIFY RESTAURANT OWNER
async function requireOwner(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.replace(/^Bearer\s+/i, "");

    if (!token) {
      return res.status(401).json({
        error: "Please log in first"
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(503).json({
        error: "Authentication is not configured"
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await pool.query(
      `SELECT u.id, u.restaurant_id, u.role, u.is_active,
              r.status AS restaurant_status
       FROM users u
       JOIN restaurants r ON r.id = u.restaurant_id
       WHERE u.id = $1`,
      [decoded.userId]
    );

    if (!result.rowCount || !result.rows[0].is_active) {
      return res.status(401).json({
        error: "Owner account is inactive"
      });
    }

    const user = result.rows[0];

    if (user.restaurant_status !== "active") {
      return res.status(403).json({
        error: "Restaurant is not active"
      });
    }

    if (user.role !== "owner") {
      return res.status(403).json({
        error: "Owner access required"
      });
    }

    req.user = {
      id: user.id,
      restaurantId: user.restaurant_id,
      role: user.role
    };

    next();

  } catch (error) {
    return res.status(401).json({
      error: "Invalid or expired login session"
    });
  }
}

router.get("/health", (_req, res) => res.json({ ok: true, message: "TableTap API is running" }));

router.get("/menu/:token", async (req, res) => {
  try {
    const t = await pool.query(
      `SELECT dt.id AS table_id, dt.table_number, r.id AS restaurant_id, r.name AS restaurant_name
       FROM dining_tables dt JOIN restaurants r ON r.id=dt.restaurant_id WHERE dt.qr_token=$1`,
      [req.params.token]
    );
    if (!t.rowCount) return res.status(404).json({ error: "Table not found" });
    const items = await pool.query(
      "SELECT id,name,description,price,category,image_url FROM menu_items WHERE restaurant_id=$1 AND available=true ORDER BY id",
      [t.rows[0].restaurant_id]
    );
    res.json({ table: t.rows[0], items: items.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get("/tables", requireOwner, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, table_number, qr_token
       FROM dining_tables
       WHERE restaurant_id = $1
       ORDER BY table_number`,
      [req.user.restaurantId]
    );

    res.json(result.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not load tables" });
  }
});
router.post("/orders", async (req, res) => {
  const { token, customerName, items, tip = 0 } = req.body;
  if (!token || !customerName || !Array.isArray(items) || !items.length)
    return res.status(400).json({ error: "Table, customer name and items are required" });
  try {
    const t = await pool.query(
      "SELECT id,restaurant_id FROM dining_tables WHERE qr_token=$1", [token]
    );
    if (!t.rowCount) return res.status(404).json({ error: "Table not found" });
    const ids = items.map(x => Number(x.id));
    const menu = await pool.query(
      "SELECT id,name,price FROM menu_items WHERE restaurant_id=$1 AND id=ANY($2::int[]) AND available=true",
      [t.rows[0].restaurant_id, ids]
    );
    const normalized = menu.rows.map(m => {
      const requested = items.find(x => Number(x.id) === m.id);
      return { id: m.id, name: m.name, price: Number(m.price), quantity: Math.max(1, Number(requested.quantity) || 1) };
    });
    if (normalized.length !== new Set(ids).size) return res.status(400).json({ error: "Invalid menu item" });
    const total = normalized.reduce((s, x) => s + x.price * x.quantity, 0);
    const result = await pool.query(
      `INSERT INTO orders(restaurant_id,table_id,customer_name,items,total,tip)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
      [t.rows[0].restaurant_id, t.rows[0].id, customerName, JSON.stringify(normalized), total, Math.max(0, Number(tip) || 0)]
    );
    res.status(201).json({ order: result.rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post("/owner/login", async (req, res) => {
  // CUSTOMER CALL WAITER
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      error: "Email and password are required"
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(503).json({
      error: "JWT_SECRET is not configured"
    });
  }

  try {
    const result = await pool.query(
      `SELECT
        u.id,
        u.restaurant_id,
        u.name,
        u.email,
        u.password_hash,
        u.role,
        u.is_active,
        r.name AS restaurant_name,
        r.status AS restaurant_status
       FROM users u
       JOIN restaurants r ON r.id = u.restaurant_id
       WHERE LOWER(u.email) = LOWER($1)`,
      [email.trim()]
    );

    if (!result.rowCount) {
      return res.status(401).json({
        error: "Invalid email or password"
      });
    }

    const user = result.rows[0];

    if (!user.is_active || user.restaurant_status !== "active") {
      return res.status(403).json({
        error: "Your account or restaurant is inactive"
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!validPassword) {
      return res.status(401).json({
        error: "Invalid email or password"
      });
    }

    const token = jwt.sign(
      {
        userId: user.id,
        restaurantId: user.restaurant_id,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.json({
      ok: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        restaurantId: user.restaurant_id,
        restaurantName: user.restaurant_name
      }
    });

  } catch (error) {
    console.error("Owner login error:", error);

    res.status(500).json({
      error: "Login failed"
    });
  }
});
router.post("/waiter-requests", async (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({ error: "Table token is required" });
  }

  try {
    const table = await pool.query(
      `SELECT id, restaurant_id
       FROM dining_tables
       WHERE qr_token = $1`,
      [token]
    );

    if (!table.rowCount) {
      return res.status(404).json({ error: "Table not found" });
    }

    const result = await pool.query(
      `INSERT INTO waiter_requests (restaurant_id, table_id)
       VALUES ($1, $2)
       RETURNING *`,
      [table.rows[0].restaurant_id, table.rows[0].id]
    );

    res.status(201).json({
      message: "Waiter has been notified",
      request: result.rows[0]
    });

  } catch (error) {
    console.error("Waiter request error:", error);
    res.status(500).json({ error: "Could not send waiter request" });
  }
});


// OWNER LOADS WAITER REQUESTS
router.get("/owner/waiter-requests", requireOwner, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         wr.id,
         wr.status,
         wr.created_at,
         dt.table_number
       FROM waiter_requests wr
       JOIN dining_tables dt ON dt.id = wr.table_id
       WHERE wr.restaurant_id = $1
       ORDER BY
         CASE WHEN wr.status = 'pending' THEN 0 ELSE 1 END,
         wr.created_at DESC`,
      [req.user.restaurantId]
    );

    res.json(result.rows);

  } catch (error) {
    console.error("Load waiter requests error:", error);
    res.status(500).json({ error: "Could not load waiter requests" });
  }
});


// OWNER MARKS WAITER REQUEST AS SERVED
router.patch("/owner/waiter-requests/:id", requireOwner, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE waiter_requests
       SET status = 'served',
           served_at = NOW()
       WHERE id = $1
         AND restaurant_id = $2
         AND status = 'pending'
       RETURNING *`,
      [req.params.id, req.user.restaurantId]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        error: "Pending waiter request not found"
      });
    }

    res.json({
      message: "Waiter request marked as served",
      request: result.rows[0]
    });

  } catch (error) {
    console.error("Update waiter request error:", error);
    res.status(500).json({ error: "Could not update waiter request" });
  }
});

router.get("/owner/orders", requireOwner, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT o.*, dt.table_number
       FROM orders o
       LEFT JOIN dining_tables dt ON dt.id = o.table_id
       WHERE o.restaurant_id = $1
       ORDER BY o.created_at DESC
       LIMIT 100`,
      [req.user.restaurantId]
    );

    res.json(result.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not load orders" });
  }
});
router.get("/owner/billing/orders", requireOwner, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         o.id,
         o.customer_name,
         o.total,
         o.tip,
         o.status,
         o.created_at,
         dt.table_number,
         COALESCE(SUM(
           CASE WHEN p.payment_status = 'paid'
           THEN p.amount ELSE 0 END
         ), 0) AS amount_paid
       FROM orders o
       LEFT JOIN dining_tables dt ON dt.id = o.table_id
       LEFT JOIN payments p ON p.order_id = o.id
         AND p.restaurant_id = o.restaurant_id
       WHERE o.restaurant_id = $1
       GROUP BY o.id, dt.table_number
       ORDER BY o.created_at DESC
       LIMIT 100`,
      [req.user.restaurantId]
    );

    const orders = result.rows.map(order => {
      const payable = Number(order.total) + Number(order.tip);
      const paid = Number(order.amount_paid);

      return {
        ...order,
        total_payable: payable,
        amount_paid: paid,
        balance_due: Math.max(0, payable - paid),
        payment_status: paid >= payable ? "paid" : "unpaid"
      };
    });

    res.json(orders);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not load billing orders" });
  }
});
router.post("/owner/billing/:id/pay", requireOwner, async (req, res) => {
  const { amount, payment_method, transaction_reference } = req.body;

  const allowedMethods = ["cash", "upi", "debit_card", "credit_card", "other"];

  const paymentAmount = Number(amount);

  if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
    return res.status(400).json({ error: "Enter a valid payment amount" });
  }

  if (!allowedMethods.includes(payment_method)) {
    return res.status(400).json({ error: "Invalid payment method" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const orderResult = await client.query(
      `SELECT id, total, tip
       FROM orders
       WHERE id = $1 AND restaurant_id = $2
       FOR UPDATE`,
      [req.params.id, req.user.restaurantId]
    );

    if (!orderResult.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Order not found" });
    }

    const order = orderResult.rows[0];
    const payable = Number(order.total) + Number(order.tip);

    const paidResult = await client.query(
      `SELECT COALESCE(SUM(amount), 0) AS paid
       FROM payments
       WHERE order_id = $1
       AND restaurant_id = $2
       AND payment_status = 'paid'`,
      [order.id, req.user.restaurantId]
    );

    const alreadyPaid = Number(paidResult.rows[0].paid);
    const balance = Math.round((payable - alreadyPaid) * 100) / 100;
    const roundedAmount = Math.round(paymentAmount * 100) / 100;

    if (roundedAmount > balance || balance <= 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: balance <= 0 ? "Order is already fully paid" : "Payment exceeds remaining balance",
        balance_due: Math.max(0, balance)
      });
    }

    const paymentResult = await client.query(
      `INSERT INTO payments
       (restaurant_id, order_id, amount, payment_method, transaction_reference, recorded_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        req.user.restaurantId,
        order.id,
        roundedAmount,
        payment_method,
        transaction_reference?.trim() || null,
        req.user.id
      ]
    );

    await client.query("COMMIT");

    res.status(201).json({
      message: "Payment recorded successfully",
      payment: paymentResult.rows[0],
      balance_due: Math.max(0, balance - roundedAmount)
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Payment recording error:", error);
    res.status(500).json({ error: "Could not record payment" });
  } finally {
    client.release();
  }
});
router.patch("/owner/orders/:id", requireOwner, async (req, res) => {
  const allowed = ["accepted", "preparing", "ready", "served"];

  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  try {
    const result = await pool.query(
      `UPDATE orders
       SET status = $1
       WHERE id = $2 AND restaurant_id = $3
       RETURNING *`,
      [
        req.body.status,
        req.params.id,
        req.user.restaurantId
      ]
    );

    if (!result.rowCount) {
      return res.status(404).json({ error: "Order not found" });
    }

    res.json(result.rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not update order" });
  }
});

router.post("/owner/menu", requireOwner, async (req, res) => {
  const {
    name,
    description = "",
    price,
    category = "Main"
  } = req.body;

  if (!name?.trim() || !Number.isFinite(Number(price)) || Number(price) <= 0) {
    return res.status(400).json({
      error: "Valid name and price required"
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO menu_items
       (restaurant_id, name, description, price, category)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        req.user.restaurantId,
        name.trim(),
        description,
        Number(price),
        category
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not add menu item" });
  }
});
router.get("/owner/menu", requireOwner, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, description, price, category, available, image_url
       FROM menu_items
       WHERE restaurant_id = $1
       ORDER BY category, name`,
      [req.user.restaurantId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load menu items" });
  }
});
router.patch("/owner/menu/:id", requireOwner, async (req, res) => {
  const { name, description, price, category } = req.body;

  if (
    !name?.trim() ||
    !Number.isFinite(Number(price)) ||
    Number(price) <= 0
  ) {
    return res.status(400).json({
      error: "Valid name and price are required"
    });
  }

  try {
    const result = await pool.query(
      `UPDATE menu_items
       SET name = $1,
           description = $2,
           price = $3,
           category = $4
       WHERE id = $5 AND restaurant_id = $6
       RETURNING *`,
      [
        name.trim(),
        description || "",
        Number(price),
        category || "Main",
        req.params.id,
        req.user.restaurantId
      ]
    );

    if (!result.rowCount) {
      return res.status(404).json({ error: "Menu item not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not update menu item" });
  }
});
// UPLOAD MENU ITEM IMAGE
router.post(
  "/owner/menu/:id/image",
  requireOwner,
  (req, res, next) => {
    upload.single("image")(req, res, (error) => {
      if (error) {
        return res.status(400).json({
          error: error.message
        });
      }

      next();
    });
  },
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        error: "Please select an image"
      });
    }

    try {
      const imageUrl = `/uploads/${req.file.filename}`;

      const result = await pool.query(
        `UPDATE menu_items
         SET image_url = $1
         WHERE id = $2 AND restaurant_id = $3
         RETURNING id, name, image_url`,
        [
          imageUrl,
          req.params.id,
          req.user.restaurantId
        ]
      );

      if (!result.rowCount) {
        return res.status(404).json({
          error: "Menu item not found"
        });
      }

      res.json({
        message: "Image uploaded successfully",
        item: result.rows[0]
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: "Image upload failed"
      });
    }
  }
);
router.delete("/owner/menu/:id", requireOwner, async (req, res) => {
  try {
    const result = await pool.query(
      `DELETE FROM menu_items
       WHERE id = $1 AND restaurant_id = $2
       RETURNING id`,
      [req.params.id, req.user.restaurantId]
    );

    if (!result.rowCount) {
      return res.status(404).json({ error: "Menu item not found" });
    }

    res.json({ message: "Menu item deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not delete menu item" });
  }
});
router.patch("/owner/menu/:id/availability", requireOwner, async (req, res) => {
  const { available } = req.body;

  if (typeof available !== "boolean") {
    return res.status(400).json({
      error: "Availability must be true or false"
    });
  }

  try {
    const result = await pool.query(
      `UPDATE menu_items
       SET available = $1
       WHERE id = $2 AND restaurant_id = $3
       RETURNING *`,
      [available, req.params.id, req.user.restaurantId]
    );

    if (!result.rowCount) {
      return res.status(404).json({ error: "Menu item not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not update availability" });
  }
});
router.post("/reviews", async (req, res) => {
  const { customerName = "Guest", rating, comment = "" } = req.body;
  if (!(Number(rating) >= 1 && Number(rating) <= 5)) return res.status(400).json({ error: "Rating must be 1 to 5" });
  try {
    const r = await pool.query("SELECT id FROM restaurants WHERE slug='demo-cafe'");
    const result = await pool.query(
      "INSERT INTO reviews(restaurant_id,customer_name,rating,comment) VALUES($1,$2,$3,$4) RETURNING *",
      [r.rows[0].id, customerName, rating, comment]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post("/payments/create", async (req, res) => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)
    return res.status(400).json({ error: "Add Razorpay test keys to backend .env first" });
  try {
    const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
    const order = await razorpay.orders.create({ amount: Math.round(Number(req.body.amount) * 100), currency: "INR", receipt: `tt_${Date.now()}` });
    res.json({ order });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post("/payments/verify", (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
    .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
  res.json({ verified: Boolean(razorpay_signature && expected === razorpay_signature) });
});

export default router;
