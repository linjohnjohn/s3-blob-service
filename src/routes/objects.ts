import { Router } from "express";
import { z } from "zod";
import { keyParam } from "../lib/keys.js";
import { asyncHandler } from "../middleware/errors.js";
import { deleteObject, listObjects } from "../s3.js";

const listQuerySchema = z.object({
  prefix: z.string().optional(),
  limit: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? 100 : Number(v)))
    .pipe(z.number().int().positive().max(1000)),
});

export const objectsRouter = Router();

objectsRouter.get(
  "/objects",
  asyncHandler(async (req, res) => {
    const { prefix, limit } = listQuerySchema.parse(req.query);
    const objects = await listObjects(prefix, limit);
    res.json({ objects });
  }),
);

objectsRouter.delete(
  /^\/objects\/(.+)$/,
  asyncHandler(async (req, res) => {
    const key = keyParam(req);
    await deleteObject(key);
    res.status(204).end();
  }),
);
