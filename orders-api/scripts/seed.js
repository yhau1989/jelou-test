"use strict";

/**
 * Seed script — run via: npm run seed
 * Inserts sample products and an example order. Safe to re-run (INSERT IGNORE).
 */

const mysql = require("mysql2/promise");

async function seed() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "jelou",
    password: process.env.DB_PASSWORD || "jelou",
    database: process.env.DB_NAME || "jelou_db",
  });

  await conn.execute(
    `INSERT IGNORE INTO products (id, sku, name, price_cents, stock) VALUES
      (1, 'WIDGET-A', 'Widget Type A',        129900, 100),
      (2, 'WIDGET-B', 'Widget Type B',         89900,  50),
      (3, 'GADGET-X', 'Gadget X Pro',         249900,  25),
      (4, 'PART-001', 'Replacement Part 001',  19900, 200),
      (5, 'PART-002', 'Replacement Part 002',  29900, 150)`,
  );

  console.log("Orders seed complete.");
  await conn.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
