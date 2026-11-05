import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import multer from "multer";
import { config } from "../config.js";
import { badRequest } from "./http.js";
import { randomToken } from "./security.js";

export type FileKind = "image" | "pdf" | "docx";

/** Detects the real type from magic bytes — the client-supplied mimetype is ignored. */
function sniff(buf: Buffer): { kind: FileKind; ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  const hex = buf.subarray(0, 12).toString("hex");
  if (hex.startsWith("ffd8ff")) return { kind: "image", ext: "jpg", mime: "image/jpeg" };
  if (hex.startsWith("89504e470d0a1a0a")) return { kind: "image", ext: "png", mime: "image/png" };
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP")
    return { kind: "image", ext: "webp", mime: "image/webp" };
  if (buf.subarray(0, 6).toString() === "GIF87a" || buf.subarray(0, 6).toString() === "GIF89a")
    return { kind: "image", ext: "gif", mime: "image/gif" };
  if (buf.subarray(0, 5).toString() === "%PDF-") return { kind: "pdf", ext: "pdf", mime: "application/pdf" };
  if (hex.startsWith("504b0304"))
    return {
      kind: "docx",
      ext: "docx",
      mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
  return null;
}

export const memoryUpload = (maxBytes = config.maxUploadBytes, maxFiles = 10) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: maxFiles, fields: 40 },
  });

const FOLDER_RE = /^[a-z0-9-]{1,40}$/;

type StoredFile = {
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  url: string;
  absPath: string;
  kind: FileKind;
};

/**
 * Validates and stores a file.
 * - images are re-encoded with sharp (strips EXIF/GPS metadata, caps at 2400px)
 * - SVG and HTML are never accepted (stored-XSS risk)
 * - `visibility: "private"` files are not web-served; they are streamed by authenticated routes only.
 */
export async function storeFile(
  file: Express.Multer.File,
  opts: { folder?: string; allow: FileKind[]; visibility?: "public" | "private" },
): Promise<StoredFile> {
  const folder = opts.folder && FOLDER_RE.test(opts.folder) ? opts.folder : "general";
  const visibility = opts.visibility ?? "public";
  const detected = sniff(file.buffer);
  if (!detected || !opts.allow.includes(detected.kind)) {
    throw badRequest(`Unsupported file type. Allowed: ${opts.allow.join(", ")}.`);
  }
  if (detected.kind === "docx" && !/\.docx$/i.test(file.originalname)) {
    throw badRequest("Only .docx Office documents are accepted.");
  }

  let data = file.buffer;
  let ext = detected.ext;
  let mime = detected.mime;
  let width: number | undefined;
  let height: number | undefined;

  if (detected.kind === "image") {
    try {
      let img = sharp(file.buffer, { animated: false, limitInputPixels: 40_000_000 }).rotate();
      img = img.resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true });
      if (ext === "png") img = img.png({ compressionLevel: 9 });
      else if (ext === "jpg") img = img.jpeg({ quality: 85, mozjpeg: true });
      else {
        img = img.webp({ quality: 85 });
        ext = "webp";
        mime = "image/webp";
      }
      const out = await img.toBuffer({ resolveWithObject: true });
      data = out.data;
      width = out.info.width;
      height = out.info.height;
    } catch {
      throw badRequest("The image could not be processed. It may be corrupted.");
    }
  }

  const base = visibility === "public" ? config.publicUploadDir : config.privateUploadDir;
  const dir = path.join(base, folder);
  await fs.mkdir(dir, { recursive: true });
  const filename = `${Date.now().toString(36)}-${randomToken(9)}.${ext}`;
  const absPath = path.join(dir, filename);
  await fs.writeFile(absPath, data, { flag: "wx" });

  const safeOriginal = file.originalname.replace(/[^\w.\- ()]/g, "_").slice(0, 150);
  return {
    filename,
    originalName: safeOriginal,
    mimeType: mime,
    size: data.length,
    width,
    height,
    url: visibility === "public" ? `/uploads/${folder}/${filename}` : `private:${folder}/${filename}`,
    absPath,
    kind: detected.kind,
  };
}

/** Resolves a stored public URL or private ref to a disk path, refusing path traversal. */
export function resolveStoredPath(urlOrRef: string): string | null {
  let base: string;
  let rel: string;
  if (urlOrRef.startsWith("/uploads/")) {
    base = config.publicUploadDir;
    rel = urlOrRef.slice("/uploads/".length);
  } else if (urlOrRef.startsWith("private:")) {
    base = config.privateUploadDir;
    rel = urlOrRef.slice("private:".length);
  } else return null;
  const abs = path.resolve(base, rel);
  if (!abs.startsWith(base + path.sep)) return null;
  return abs;
}

export async function removeStoredFile(urlOrRef: string) {
  const p = resolveStoredPath(urlOrRef);
  if (p) await fs.rm(p, { force: true });
}
