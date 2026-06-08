import { randomUUID } from "node:crypto";
import type { Request } from "express";
import { BadRequest } from "../middleware/errors.js";

export class InvalidFilenameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidFilenameError";
  }
}

export function slugify(filename: string): string {
  return filename
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function generateKey(filename: string): string {
  const safe = slugify(filename);
  if (!safe) {
    throw new InvalidFilenameError("filename produced an empty slug");
  }
  return `${randomUUID()}/${safe}`;
}

export function keyParam(req: Request): string {
  const raw = req.params[0];
  if (typeof raw !== "string" || raw.length === 0) {
    throw BadRequest("missing object key");
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw BadRequest("malformed object key");
  }
  if (decoded.length === 0) {
    throw BadRequest("empty object key");
  }
  return decoded;
}
