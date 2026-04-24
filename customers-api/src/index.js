"use strict";

// Load env vars when running outside Docker (local dev without --env-file flag)
if (!process.env.JWT_SECRET) {
  try {
    require("fs").accessSync(".env");
    require("child_process");
  } catch {}
}

const app = require("./app");
const PORT = Number(process.env.PORT) || 3001;

app.listen(PORT, () => {
  console.log(`Customers API listening on port ${PORT}`);
});
