"use strict";

/**
 * Seed script — run via: npm run seed
 * Connects using .env (or env vars already set) and inserts sample customers.
 * Uses INSERT IGNORE so it is safe to run multiple times.
 */

// Support --env-file in Node 20.6+; fallback to manual dotenv load
try {
  require("fs").accessSync(".env");
  // Node 24 supports --env-file; if this file is invoked directly, vars may already be set
} catch {}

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
    `INSERT IGNORE INTO customers (id, name, email, phone) VALUES
      (1, 'ACME Corp',         'ops@acme.com',           '+1-555-0100'),
      (2, 'Globex Industries', 'orders@globex.com',      '+1-555-0200'),
      (3, 'Initech LLC',       'purchasing@initech.com', '+1-555-0300')`,
  );

  console.log("Customers seed complete.");
  await conn.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
