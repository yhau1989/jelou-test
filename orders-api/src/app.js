"use strict";

const express = require("express");

const authRouter = require("./routes/auth");
const productsRouter = require("./routes/products");
const ordersRouter = require("./routes/orders");
const errorHandler = require("./middleware/errorHandler");
const notFound = require("./middleware/notFound");

const app = express();

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "orders-api" });
});

app.use(authRouter);
app.use("/products", productsRouter);
app.use("/orders", ordersRouter);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
