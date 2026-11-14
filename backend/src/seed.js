import { pool } from "./db.js";

const r = await pool.query(
  `INSERT INTO restaurants(name,slug) VALUES($1,$2)
   ON CONFLICT(slug) DO UPDATE SET name=EXCLUDED.name RETURNING id`,
  ["TableTap Demo Cafe", "demo-cafe"]
);
const restaurantId = r.rows[0].id;
for (let i = 1; i <= 5; i++) {
  await pool.query(
    `INSERT INTO dining_tables(restaurant_id,table_number,qr_token)
     VALUES($1,$2,$3) ON CONFLICT(qr_token) DO NOTHING`,
    [restaurantId, i, `demo-table-${i}`]
  );
}
const count = await pool.query("SELECT COUNT(*) FROM menu_items WHERE restaurant_id=$1", [restaurantId]);
if (Number(count.rows[0].count) === 0) {
  const items = [
    ["Paneer Tikka", "Smoky grilled paneer with spices", 220, "Starters"],
    ["Veg Burger", "Classic vegetable burger", 150, "Snacks"],
    ["Masala Dosa", "Crispy dosa with potato masala", 130, "Main"],
    ["Cold Coffee", "Chilled coffee", 100, "Drinks"]
  ];
  for (const item of items) {
    await pool.query(
      "INSERT INTO menu_items(restaurant_id,name,description,price,category) VALUES($1,$2,$3,$4,$5)",
      [restaurantId, ...item]
    );
  }
}
console.log("Demo cafe and sample menu are ready.");
await pool.end();
