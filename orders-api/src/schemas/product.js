"use strict";

const { z } = require("zod");

const createProductSchema = z.object({
  sku: z.string().min(1).max(100),
  name: z.string().min(1).max(255),
  price_cents: z.number().int().positive(),
  stock: z.number().int().nonnegative().default(0),
});

const updateProductSchema = z
  .object({
    price_cents: z.number().int().positive().optional(),
    stock: z.number().int().nonnegative().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

const listProductsSchema = z.object({
  search: z.string().max(255).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

module.exports = {
  createProductSchema,
  updateProductSchema,
  listProductsSchema,
};
