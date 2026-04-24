"use strict";

/**
 * Minimal HTTP helpers using Node 18+ built-in fetch.
 * All errors are enriched with a `.status` property so the handler
 * can propagate the correct HTTP status code back to the caller.
 */

async function get(url, serviceToken) {
  let response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${serviceToken}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch (networkErr) {
    const err = new Error(`Upstream unreachable: ${url}`);
    err.status = 502;
    throw err;
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(body.error || `Upstream returned ${response.status}`);
    err.status = response.status >= 500 ? 502 : response.status;
    throw err;
  }

  return body;
}

async function post(url, data, headers = {}) {
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(8000),
    });
  } catch (networkErr) {
    const err = new Error(`Upstream unreachable: ${url}`);
    err.status = 502;
    throw err;
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(body.error || `Upstream returned ${response.status}`);
    err.status = response.status >= 500 ? 502 : response.status;
    throw err;
  }

  return body;
}

module.exports = { get, post };
