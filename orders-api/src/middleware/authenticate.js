"use strict";

const jwt = require("jsonwebtoken");

/**
 * Combined auth middleware — accepts either a valid JWT or the shared SERVICE_TOKEN.
 * JWT is used by human operators; SERVICE_TOKEN by internal services and the Lambda.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ error: "Missing or invalid Authorization header" });
  }

  const token = authHeader.slice(7);

  // Service-to-service shortcut
  if (process.env.SERVICE_TOKEN && token === process.env.SERVICE_TOKEN) {
    req.user = { role: "service" };
    return next();
  }

  // Operator JWT
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

module.exports = authenticate;
