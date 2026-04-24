"use strict";

const express = require("express");

const authRouter = require("./routes/auth");
const customersRouter = require("./routes/customers");
const internalRouter = require("./routes/internal");
const errorHandler = require("./middleware/errorHandler");
const notFound = require("./middleware/notFound");

const app = express();

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "customers-api" });
});

app.use(authRouter);
app.use("/customers", customersRouter);
app.use(internalRouter);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
