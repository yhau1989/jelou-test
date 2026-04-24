"use strict";

const { Router } = require("express");
const jwt = require("jsonwebtoken");

const router = Router();

/**
 * POST /auth/token
 * Issues a short-lived JWT for backoffice operator access.
 */
router.post("/auth/token", (req, res) => {
  const { email, password } = req.body ?? {};

  if (
    typeof email === "string" &&
    typeof password === "string" &&
    email === process.env.ADMIN_EMAIL &&
    password === process.env.ADMIN_PASSWORD
  ) {
    const token = jwt.sign(
      { sub: email, role: "admin" },
      process.env.JWT_SECRET,
      { expiresIn: "1h" },
    );
    return res.json({ token, expiresIn: 3600 });
  }

  return res.status(401).json({ error: "Invalid credentials" });
});

module.exports = router;
