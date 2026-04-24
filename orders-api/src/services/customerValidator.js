"use strict";

/**
 * Validates that a customer exists and is not soft-deleted by calling
 * the Customers API internal endpoint.
 *
 * @param {number} customerId
 * @returns {Promise<object>} customer object
 * @throws if the customer is not found or the upstream call fails
 */
async function validateCustomer(customerId) {
  const baseUrl = process.env.CUSTOMERS_API_BASE || "http://localhost:3001";
  const serviceToken = process.env.SERVICE_TOKEN;

  let response;
  try {
    response = await fetch(`${baseUrl}/internal/customers/${customerId}`, {
      headers: { Authorization: `Bearer ${serviceToken}` },
      signal: AbortSignal.timeout(5000),
    });
  } catch (networkErr) {
    const err = new Error("Customers service is unreachable");
    err.status = 502;
    throw err;
  }

  if (response.status === 404) {
    const err = new Error(`Customer ${customerId} not found`);
    err.status = 422;
    throw err;
  }

  if (!response.ok) {
    const err = new Error("Failed to validate customer");
    err.status = 502;
    throw err;
  }

  const body = await response.json();
  return body.data;
}

module.exports = { validateCustomer };
