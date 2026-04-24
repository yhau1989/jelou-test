"use strict";

const app = require("./app");
const PORT = Number(process.env.PORT) || 3002;

app.listen(PORT, () => {
  console.log(`Orders API listening on port ${PORT}`);
});
