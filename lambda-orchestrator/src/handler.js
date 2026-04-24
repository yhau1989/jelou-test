"use strict";

const { orchestratorSchema } = require("./schemas");
const http = require("./http");

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/**
 * POST /orchestrator/create-and-confirm-order
 *
 * Orchestrates the full flow:
 *   1. Validate customer  (Customers API — /internal/customers/:id)
 *   2. Create order       (Orders API    — POST /orders)
 *   3. Confirm order      (Orders API    — POST /orders/:id/confirm)
 *
 * Returns a consolidated JSON with customer + confirmed order.
 */
module.exports.createAndConfirmOrder = async (event) => {
  // Parse and validate input
  let input;
  try {
    const raw =
      typeof event.body === "string"
        ? JSON.parse(event.body)
        : (event.body ?? {});
    input = orchestratorSchema.parse(raw);
  } catch (err) {
    return json(422, {
      success: false,
      error: "Validation failed",
      issues: err.errors ?? err.message,
    });
  }

  const { customer_id, items, idempotency_key, correlation_id } = input;
  const customersBase = process.env.CUSTOMERS_API_BASE;
  const ordersBase = process.env.ORDERS_API_BASE;
  const serviceToken = process.env.SERVICE_TOKEN;

  try {
    // 1. Validate customer
    const customerResponse = await http.get(
      `${customersBase}/internal/customers/${customer_id}`,
      serviceToken,
    );
    const customer = customerResponse.data;

    // 2. Create order
    const orderResponse = await http.post(
      `${ordersBase}/orders`,
      { customer_id, items },
      { Authorization: `Bearer ${serviceToken}` },
    );
    const createdOrder = orderResponse.data;

    // 3. Confirm order (idempotent)
    const confirmResponse = await http.post(
      `${ordersBase}/orders/${createdOrder.id}/confirm`,
      {},
      {
        Authorization: `Bearer ${serviceToken}`,
        "X-Idempotency-Key": idempotency_key,
      },
    );
    const confirmedOrder = confirmResponse.data;

    return json(201, {
      success: true,
      correlationId: correlation_id ?? null,
      data: {
        customer,
        order: {
          id: confirmedOrder.id,
          status: confirmedOrder.status,
          total_cents: confirmedOrder.totalCents,
          items: (confirmedOrder.items ?? []).map((i) => ({
            product_id: i.productId,
            qty: i.qty,
            unit_price_cents: i.unitPriceCents,
            subtotal_cents: i.subtotalCents,
          })),
        },
      },
    });
  } catch (err) {
    const status = err.status || 500;
    return json(status, {
      success: false,
      correlationId: correlation_id ?? null,
      error: err.message || "Internal Server Error",
    });
  }
};
