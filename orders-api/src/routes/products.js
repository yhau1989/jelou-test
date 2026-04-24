"use strict";

const { Router } = require("express");
const { eq, and, like, gt } = require("drizzle-orm");

const { db } = require("../db/client");
const { products } = require("../db/schema");
const authenticate = require("../middleware/authenticate");
const {
  createProductSchema,
  updateProductSchema,
  listProductsSchema,
} = require("../schemas/product");

const router = Router();

// ---------------------------------------------------------------------------
// POST /products
// ---------------------------------------------------------------------------
router.post("/", authenticate, async (req, res, next) => {
  try {
    const data = createProductSchema.parse(req.body);

    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.sku, data.sku))
      .limit(1);

    if (existing) {
      return res.status(409).json({ error: "SKU already exists" });
    }

    const result = await db.insert(products).values({
      sku: data.sku,
      name: data.name,
      priceCents: data.price_cents,
      stock: data.stock,
    });

    const insertId = result[0].insertId;

    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, insertId))
      .limit(1);

    return res.status(201).json({ data: product });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// PATCH /products/:id
// ---------------------------------------------------------------------------
router.patch("/:id", authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid id" });
    }

    const data = updateProductSchema.parse(req.body);

    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: "Product not found" });
    }

    const updates = {};
    if (data.price_cents !== undefined) updates.priceCents = data.price_cents;
    if (data.stock !== undefined) updates.stock = data.stock;

    await db.update(products).set(updates).where(eq(products.id, id));

    const [updated] = await db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    return res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /products/:id
// ---------------------------------------------------------------------------
router.get("/:id", authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid id" });
    }

    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    return res.json({ data: product });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /products  (cursor-paginated, optional search)
// ---------------------------------------------------------------------------
router.get("/", authenticate, async (req, res, next) => {
  try {
    const { search, cursor, limit } = listProductsSchema.parse(req.query);

    const decodedCursor = cursor
      ? Number(Buffer.from(cursor, "base64url").toString())
      : 0;

    const filters = [
      search ? like(products.name, `%${search}%`) : undefined,
      decodedCursor > 0 ? gt(products.id, decodedCursor) : undefined,
    ].filter(Boolean);

    const rows = await db
      .select()
      .from(products)
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(products.id)
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore
      ? Buffer.from(String(data[data.length - 1].id)).toString("base64url")
      : null;

    return res.json({ data, nextCursor });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
