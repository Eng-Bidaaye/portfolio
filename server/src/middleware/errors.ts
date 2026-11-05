import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { config } from "../config.js";
import { HttpError } from "../lib/http.js";

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: "Not found", path: req.path });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err instanceof multer.MulterError) {
    const msg = err.code === "LIMIT_FILE_SIZE" ? `File too large (max ${config.MAX_UPLOAD_MB} MB).` : `Upload error: ${err.message}`;
    return res.status(400).json({ error: msg });
  }
  const e = err as { code?: string; meta?: unknown; type?: string; status?: number };
  // Prisma known errors
  if (e?.code === "P2002") return res.status(409).json({ error: "A record with this value already exists.", details: e.meta });
  if (e?.code === "P2025") return res.status(404).json({ error: "Record not found." });
  if (e?.code === "P2003") return res.status(400).json({ error: "Related record does not exist." });
  if (e?.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON body." });
  if (e?.type === "entity.too.large") return res.status(413).json({ error: "Request body too large." });
  // http-errors raised by Express internals (e.g. send/static) carry a safe 4xx status
  if (typeof e?.status === "number" && e.status >= 400 && e.status < 500)
    return res.status(e.status).json({ error: e.status === 404 ? "Not found" : "Request error" });

  console.error(`[${req.method} ${req.path}]`, err);
  // Never leak stack traces or internals in production.
  res.status(500).json({ error: "Internal server error", ...(config.isProd ? {} : { message: (err as Error)?.message }) });
}
