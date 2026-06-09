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

// TODO (practice): implement POST /uploads.
//
// Goal: client posts { filename, contentType } and gets back a short-lived
// presigned PUT URL plus the server-chosen object key.
//
// Pseudocode:
//   1. Validate req.body using bodySchema. On failure, ZodError bubbles to the
//      central error handler and becomes a 400 — no try/catch needed here.
//   2. Generate the S3 key from the validated filename (UUID prefix + slug).
//   3. Ask S3 for a 15-minute presigned PUT URL for that key + contentType.
//   4. Send the helper's result back as JSON.
//
// What's already imported and ready to use:
//   - bodySchema.parse(req.body) -> { filename, contentType } (throws on bad input)
//   - generateKey(filename) -> "<uuid>/<slug>"
//   - getUploadUrl(key, contentType) -> { key, uploadUrl, expiresIn }
//
// Hints:
//   - asyncHandler is already wrapping the function; thrown errors flow to the
//     central error middleware, so no manual try/catch.
//   - Don't reshape the helper's return — it already matches the response
//     contract { key, uploadUrl, expiresIn: 900 }.
//
uploadsRouter.post(
  "/uploads",
  asyncHandler(async (_req, _res) => {
    /**
     - validate request parameters, file metadata, content type, size etc
     - generate s3 key
    - Get and return presigned url for upload under that key
     */ 
    const { filename, contentType }  = bodySchema.parse(_req.body);
    
    const uid = generateKey(filename);
    const presignedUrl = await getUploadUrl(uid, contentType);
    _res.json(presignedUrl);
  }),
);
