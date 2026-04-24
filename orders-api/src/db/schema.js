"use strict";

const {
  mysqlTable,
  int,
  varchar,
  datetime,
  mysqlEnum,
  json,
} = require("drizzle-orm/mysql-core");
const { sql } = require("drizzle-orm");

const products = mysqlTable("products", {
  id: int("id", { unsigned: true }).autoincrement().primaryKey(),
  sku: varchar("sku", { length: 100 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  priceCents: int("price_cents", { unsigned: true }).notNull(),
  stock: int("stock", { unsigned: true }).notNull().default(0),
  createdAt: datetime("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

const orders = mysqlTable("orders", {
  id: int("id", { unsigned: true }).autoincrement().primaryKey(),
  customerId: int("customer_id", { unsigned: true }).notNull(),
  status: mysqlEnum("status", ["CREATED", "CONFIRMED", "CANCELED"])
    .notNull()
    .default("CREATED"),
  totalCents: int("total_cents", { unsigned: true }).notNull().default(0),
  createdAt: datetime("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

const orderItems = mysqlTable("order_items", {
  id: int("id", { unsigned: true }).autoincrement().primaryKey(),
  orderId: int("order_id", { unsigned: true }).notNull(),
  productId: int("product_id", { unsigned: true }).notNull(),
  qty: int("qty", { unsigned: true }).notNull(),
  unitPriceCents: int("unit_price_cents", { unsigned: true }).notNull(),
  subtotalCents: int("subtotal_cents", { unsigned: true }).notNull(),
});

const idempotencyKeys = mysqlTable("idempotency_keys", {
  key: varchar("key", { length: 255 }).primaryKey(),
  targetType: varchar("target_type", { length: 50 }).notNull(),
  targetId: int("target_id", { unsigned: true }),
  status: mysqlEnum("status", ["PROCESSING", "DONE"])
    .notNull()
    .default("PROCESSING"),
  responseBody: json("response_body"),
  createdAt: datetime("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  expiresAt: datetime("expires_at").notNull(),
});

module.exports = { products, orders, orderItems, idempotencyKeys };
