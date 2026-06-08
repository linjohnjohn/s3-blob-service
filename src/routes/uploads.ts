import { Router } from "express";
import { z } from "zod";
import { generateKey } from "../lib/keys.js";
import { asyncHandler } from "../middleware/errors.js";
import { getUploadUrl } from "../s3.js";

const bodySchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z
    .string()
    .regex(
      /^[\w.+-]+\/[\w.+-]+(\s*;\s*[\w.-]+=[\w.+-]+)*$/,
      "contentType must be a valid MIME type",
    ),
});

export const uploadsRouter = Router();

uploadsRouter.post(
  "/uploads",
  asyncHandler(async (req, res) => {
    const { filename, contentType } = bodySchema.parse(req.body);
    const key = generateKey(filename);
    const result = await getUploadUrl(key, contentType);
    res.json(result);
  }),
);
