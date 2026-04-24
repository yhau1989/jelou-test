"use strict";

const { eq } = require("drizzle-orm");
const { db } = require("../db/client");
const { idempotencyKeys } = require("../db/schema");

/**
 * Idempotency middleware for POST /orders/:id/confirm.
 *
 * - Requires the X-Idempotency-Key header.
 * - If the key was already processed successfully (DONE), returns the cached response.
 * - If the key is currently being processed, returns 409.
 * - Otherwise inserts the key as PROCESSING and attaches a `res.locals.saveIdempotencyResult`
 *   helper for the route handler to call once it has a final response.
 */
async function idempotencyMiddleware(req, res, next) {
  const key = req.headers["x-idempotency-key"];
  if (!key) {
    return res
      .status(400)
      .json({ error: "X-Idempotency-Key header is required" });
  }

  try {
    const [existing] = await db
      .select()
      .from(idempotencyKeys)
      .where(eq(idempotencyKeys.key, key))
      .limit(1);

    if (existing) {
      if (existing.status === "DONE") {
        const cached = existing.responseBody;
        return res.status(cached.statusCode).json(cached.body);
      }
      return res
        .status(409)
        .json({ error: "This idempotency key is already being processed" });
    }

    await db.insert(idempotencyKeys).values({
      key,
      targetType: "order-confirm",
      status: "PROCESSING",
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    // Helper attached to res.locals so the route handler can persist the final result
    res.locals.saveIdempotencyResult = async (statusCode, body, targetId) => {
      await db
        .update(idempotencyKeys)
        .set({
          status: "DONE",
          targetId: targetId || null,
          responseBody: { statusCode, body },
        })
        .where(eq(idempotencyKeys.key, key));
    };

    next();
  } catch (err) {
    // Duplicate key insert = race condition; re-read and respond accordingly
    if (err.code === "ER_DUP_ENTRY") {
      const [race] = await db
        .select()
        .from(idempotencyKeys)
        .where(eq(idempotencyKeys.key, key))
        .limit(1);

      if (race?.status === "DONE") {
        return res
          .status(race.responseBody.statusCode)
          .json(race.responseBody.body);
      }
      return res
        .status(409)
        .json({ error: "This idempotency key is already being processed" });
    }
    next(err);
  }
}

module.exports = idempotencyMiddleware;
