"use strict";

const { Router } = require("express");
const { eq, and, isNull } = require("drizzle-orm");

const { db } = require("../db/client");
const { customers } = require("../db/schema");
const serviceTokenAuth = require("../middleware/serviceTokenAuth");

const router = Router();

/**
 * GET /internal/customers/:id
 * Service-to-service endpoint — requires Bearer SERVICE_TOKEN.
 * Returns the same shape as the public GET /customers/:id.
 */
router.get(
  "/internal/customers/:id",
  serviceTokenAuth,
  async (req, res, next) => {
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
  },
);

module.exports = router;
