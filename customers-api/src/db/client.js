"use strict";

const { drizzle } = require("drizzle-orm/mysql2");
const mysql = require("mysql2/promise");
const schema = require("./schema");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "jelou",
  password: process.env.DB_PASSWORD || "jelou",
  database: process.env.DB_NAME || "jelou_db",
  waitForConnections: true,
  connectionLimit: 10,
  multipleStatements: false,
});

const db = drizzle(pool, { schema, mode: "default" });

module.exports = { db, pool };
