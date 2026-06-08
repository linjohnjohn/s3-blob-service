import { fileURLToPath } from "node:url";
import express from "express";
import { config } from "./config.js";
import { errorHandler } from "./middleware/errors.js";
import { downloadsRouter } from "./routes/downloads.js";
import { healthRouter } from "./routes/health.js";
import { objectsRouter } from "./routes/objects.js";
import { uploadsRouter } from "./routes/uploads.js";

const app = express();
app.use(express.json());

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
  });
  next();
});

const publicDir = fileURLToPath(new URL("../public", import.meta.url));
app.use(express.static(publicDir));

app.use(healthRouter);
app.use(uploadsRouter);
app.use(downloadsRouter);
app.use(objectsRouter);

app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`s3-blob-service listening on :${config.port} (bucket=${config.bucket}, region=${config.region})`);
});
