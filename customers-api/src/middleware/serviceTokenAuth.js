"use strict";

function serviceTokenAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing Authorization header" });
  }
  const token = authHeader.slice(7);
  if (!process.env.SERVICE_TOKEN || token !== process.env.SERVICE_TOKEN) {
    return res.status(403).json({ error: "Forbidden" });
  }
  next();
}

module.exports = serviceTokenAuth;
