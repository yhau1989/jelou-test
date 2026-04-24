"use strict";

function errorHandler(err, req, res, next) {
  // eslint-disable-line no-unused-vars
  if (err.name === "ZodError") {
    return res.status(422).json({
      error: "Validation failed",
      issues: err.errors,
    });
  }

  const status = err.status || err.statusCode || 500;
  const message = err.message || "Internal Server Error";

  if (status >= 500) {
    console.error(err);
  }

  return res.status(status).json({ error: message });
}

module.exports = errorHandler;
