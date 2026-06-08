import { Router } from "express";
import { keyParam } from "../lib/keys.js";
import { asyncHandler, NotFound } from "../middleware/errors.js";
import { getDownloadUrl, objectExists } from "../s3.js";

export const downloadsRouter = Router();

// TODO (practice): implement GET /downloads/:key.
//
// Goal: client asks for an object's download URL by key; server returns a
// short-lived presigned GET URL — but only if the object actually exists.
//
// Pseudocode:
//   1. Pull the key out of the request path. Keys may contain "/" so the
//      route below uses a regex capture; keyParam(req) handles decoding,
//      malformed encoding, and empty-key checks (throws 400 on bad input).
//   2. Check whether the object exists in S3 via a HEAD request. If not,
//      throw NotFound so the central handler returns 404.
//   3. Ask S3 for a 5-minute presigned GET URL for the key.
//   4. Send the helper's result back as JSON.
//
// What's already imported and ready to use:
//   - keyParam(req) -> string  (decoded, validated key from req.params[0])
//   - objectExists(key) -> Promise<boolean>
//   - getDownloadUrl(key) -> { key, downloadUrl, expiresIn }
//   - NotFound("message") -> HttpError with status 404
//
// Why we HEAD first: presigning a GET for a non-existent object would still
// hand the client a "valid" URL that 404s on use — confusing. Better to fail
// fast at the broker.
//
// Note the route pattern: `/^\/downloads\/(.+)$/` — Express 4's `:key`
// shorthand stops at the first "/", which is wrong for slash-bearing keys.
//
downloadsRouter.get(
  /^\/downloads\/(.+)$/,
  asyncHandler(async (_req, _res) => {
    throw new Error("TODO: implement GET /downloads/:key");
  }),
);
