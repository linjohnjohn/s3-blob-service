import { Router } from "express";
import { keyParam } from "../lib/keys.js";
import { asyncHandler, NotFound } from "../middleware/errors.js";
import { getDownloadUrl, objectExists } from "../s3.js";

export const downloadsRouter = Router();

// :key may contain "/", so capture the entire remaining path with a regex route.
downloadsRouter.get(
  /^\/downloads\/(.+)$/,
  asyncHandler(async (req, res) => {
    const key = keyParam(req);
    if (!(await objectExists(key))) {
      throw NotFound(`object not found: ${key}`);
    }
    const result = await getDownloadUrl(key);
    res.json(result);
  }),
);
