"use strict";

const { Router } = require("express");
const { eq, and, like, gt, isNull } = require("drizzle-orm");

const { db } = require("../db/client");
const { customers } = require("../db/schema");
const jwtAuth = require("../middleware/jwtAuth");
const {
  createCustomerSchema,
  updateCustomerSchema,
  listCustomersSchema,
} = require("../schemas/customer");

const router = Router();

// ---------------------------------------------------------------------------
// POST /customers
// ---------------------------------------------------------------------------
router.post("/", jwtAuth, async (req, res, next) => {
  try {
    const data = createCustomerSchema.parse(req.body);

    const [existing] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.email, data.email), isNull(customers.deletedAt)))
      .limit(1);

    if (existing) {
      return res.status(409).json({ error: "Email already in use" });
    }

    const result = await db.insert(customers).values({
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
    });

    const insertId = result[0].insertId;

    const [customer] = await db
      .select()
      .from(customers)
      .where(eq(customers.id, insertId))
      .limit(1);

    return res.status(201).json({ data: customer });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /customers  (cursor-paginated, optional search)
// ---------------------------------------------------------------------------
router.get("/", jwtAuth, async (req, res, next) => {
  try {
    const { search, cursor, limit } = listCustomersSchema.parse(req.query);

    const decodedCursor = cursor
      ? Number(Buffer.from(cursor, "base64url").toString())
      : 0;

    const filters = [
      isNull(customers.deletedAt),
      search ? like(customers.name, `%${search}%`) : undefined,
      decodedCursor > 0 ? gt(customers.id, decodedCursor) : undefined,
    ].filter(Boolean);

    const rows = await db
      .select()
      .from(customers)
      .where(and(...filters))
      .orderBy(customers.id)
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

// ---------------------------------------------------------------------------
// GET /customers/:id
// ---------------------------------------------------------------------------
router.get("/:id", jwtAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid id" });
    }

    const [customer] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
      .limit(1);

    if (!customer) {
      return res.status(404).json({ error: "Customer not found" });
    }

    return res.json({ data: customer });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// PUT /customers/:id
// ---------------------------------------------------------------------------
router.put("/:id", jwtAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid id" });
    }

    const data = updateCustomerSchema.parse(req.body);

    const [existing] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: "Customer not found" });
    }

    if (data.email) {
      const [emailTaken] = await db
        .select({ id: customers.id })
        .from(customers)
        .where(
          and(eq(customers.email, data.email), isNull(customers.deletedAt)),
        )
        .limit(1);

      if (emailTaken && emailTaken.id !== id) {
        return res.status(409).json({ error: "Email already in use" });
      }
    }

    const updates = {};
    if (data.name !== undefined) updates.name = data.name;
    if (data.email !== undefined) updates.email = data.email;
    if ("phone" in data) updates.phone = data.phone;

    await db.update(customers).set(updates).where(eq(customers.id, id));

    const [updated] = await db
      .select()
      .from(customers)
      .where(eq(customers.id, id))
      .limit(1);

    return res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// DELETE /customers/:id  (soft delete)
// ---------------------------------------------------------------------------
router.delete("/:id", jwtAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid id" });
    }

    const [existing] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: "Customer not found" });
    }

    await db
      .update(customers)
      .set({ deletedAt: new Date() })
      .where(eq(customers.id, id));

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
