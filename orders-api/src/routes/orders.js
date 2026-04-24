"use strict";

const { Router } = require("express");
const { eq, and, gte, lte, gt, sql } = require("drizzle-orm");

const { db } = require("../db/client");
const { orders, orderItems, products } = require("../db/schema");
const authenticate = require("../middleware/authenticate");
const idempotencyMiddleware = require("../middleware/idempotency");
const { validateCustomer } = require("../services/customerValidator");
const { createOrderSchema, listOrdersSchema } = require("../schemas/order");

const router = Router();

// ---------------------------------------------------------------------------
// POST /orders
// ---------------------------------------------------------------------------
router.post("/", authenticate, async (req, res, next) => {
  try {
    const { customer_id, items } = createOrderSchema.parse(req.body);

    // Validate customer exists via Customers API
    await validateCustomer(customer_id);

    let createdOrder;
    let createdItems;

    await db.transaction(async (tx) => {
      let totalCents = 0;
      const itemDetails = [];

      // Lock products, validate stock
      for (const item of items) {
        const [product] = await tx
          .select()
          .from(products)
          .where(eq(products.id, item.product_id))
          .for("update")
          .limit(1);

        if (!product) {
          const err = new Error(`Product ${item.product_id} not found`);
          err.status = 422;
          throw err;
        }

        if (product.stock < item.qty) {
          const err = new Error(
            `Insufficient stock for product ${item.product_id}: available ${product.stock}, requested ${item.qty}`,
          );
          err.status = 422;
          throw err;
        }

        const subtotalCents = product.priceCents * item.qty;
        totalCents += subtotalCents;
        itemDetails.push({
          productId: item.product_id,
          qty: item.qty,
          unitPriceCents: product.priceCents,
          subtotalCents,
        });
      }

      // Insert order
      const orderResult = await tx.insert(orders).values({
        customerId: customer_id,
        status: "CREATED",
        totalCents,
      });
      const orderId = orderResult[0].insertId;

      // Insert items and decrement stock
      for (const item of itemDetails) {
        await tx.insert(orderItems).values({
          orderId,
          productId: item.productId,
          qty: item.qty,
          unitPriceCents: item.unitPriceCents,
          subtotalCents: item.subtotalCents,
        });

        await tx
          .update(products)
          .set({ stock: sql`stock - ${item.qty}` })
          .where(eq(products.id, item.productId));
      }

      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);

      const rows = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      createdOrder = order;
      createdItems = rows;
    });

    return res
      .status(201)
      .json({ data: { ...createdOrder, items: createdItems } });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /orders/:id  — must be defined before GET /
// ---------------------------------------------------------------------------
router.get("/:id", authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid id" });
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);

    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, id));

    return res.json({ data: { ...order, items } });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /orders  (filtered, cursor-paginated)
// ---------------------------------------------------------------------------
router.get("/", authenticate, async (req, res, next) => {
  try {
    const { status, from, to, cursor, limit } = listOrdersSchema.parse(
      req.query,
    );

    const decodedCursor = cursor
      ? Number(Buffer.from(cursor, "base64url").toString())
      : 0;

    const filters = [
      status ? eq(orders.status, status) : undefined,
      from ? gte(orders.createdAt, new Date(from)) : undefined,
      to ? lte(orders.createdAt, new Date(to)) : undefined,
      decodedCursor > 0 ? gt(orders.id, decodedCursor) : undefined,
    ].filter(Boolean);

    const rows = await db
      .select()
      .from(orders)
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(orders.id)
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
// POST /orders/:id/confirm  (idempotent via X-Idempotency-Key)
// ---------------------------------------------------------------------------
router.post(
  "/:id/confirm",
  authenticate,
  idempotencyMiddleware,
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid id" });
      }

      const [order] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, id))
        .limit(1);

      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      if (order.status === "CANCELED") {
        return res
          .status(422)
          .json({ error: "Cannot confirm a canceled order" });
      }

      // Already confirmed — idempotent return
      if (order.status !== "CONFIRMED") {
        await db
          .update(orders)
          .set({ status: "CONFIRMED" })
          .where(eq(orders.id, id));
      }

      const [confirmed] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, id))
        .limit(1);

      const orderItemRows = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, id));

      const responseBody = { data: { ...confirmed, items: orderItemRows } };

      if (res.locals.saveIdempotencyResult) {
        await res.locals.saveIdempotencyResult(200, responseBody, id);
      }

      return res.json(responseBody);
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// POST /orders/:id/cancel
// ---------------------------------------------------------------------------
router.post("/:id/cancel", authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid id" });
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);

    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    if (order.status === "CANCELED") {
      return res.status(422).json({ error: "Order is already canceled" });
    }

    if (order.status === "CONFIRMED") {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
      if (order.createdAt < tenMinutesAgo) {
        return res.status(422).json({
          error: "Cannot cancel a confirmed order after the 10-minute window",
        });
      }
    }

    await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({ status: "CANCELED" })
        .where(eq(orders.id, id));

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, id));

      for (const item of items) {
        await tx
          .update(products)
          .set({ stock: sql`stock + ${item.qty}` })
          .where(eq(products.id, item.productId));
      }
    });

    const [canceled] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);

    return res.json({ data: canceled });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
