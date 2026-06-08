import type { NextFunction, Request, RequestHandler, Response } from "express";
import { ZodError } from "zod";
import { InvalidFilenameError } from "../lib/keys.js";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const NotFound = (message = "not found") => new HttpError(404, "NOT_FOUND", message);
export const BadRequest = (message: string) => new HttpError(400, "BAD_REQUEST", message);

// Wrap async handlers so thrown/rejected errors flow to the error middleware.
export function asyncHandler<T extends RequestHandler>(handler: T): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err instanceof ZodError) {
    const message = err.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message } });
    return;
  }
  if (err instanceof InvalidFilenameError) {
    res.status(400).json({ error: { code: "BAD_REQUEST", message: err.message } });
    return;
  }
  console.error("unhandled error:", err);
  res.status(500).json({ error: { code: "INTERNAL", message: "internal error" } });
}
