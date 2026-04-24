"use strict";

const {
  mysqlTable,
  int,
  varchar,
  datetime,
} = require("drizzle-orm/mysql-core");
const { sql } = require("drizzle-orm");

const customers = mysqlTable("customers", {
  id: int("id", { unsigned: true }).autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  createdAt: datetime("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  deletedAt: datetime("deleted_at"),
});

module.exports = { customers };
