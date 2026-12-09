import fs from "node:fs";
import path from "node:path";

export function getStorageRoot(): string {
  const configured = process.env.STORAGE_DIR || "./storage";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

export function getOriginalsDir(): string {
  const dir = path.join(getStorageRoot(), "originals");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getThumbsDir(): string {
  const dir = path.join(getStorageRoot(), "thumbs");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function isSafeFilename(filename: string): boolean {
  if (!filename || filename.length > 200) return false;
  if (filename.includes("/") || filename.includes("\\") || filename.includes("..")) {
    return false;
  }
  return /^[a-zA-Z0-9._-]+$/.test(filename);
}

export function saveOriginalFile(filename: string, buffer: Buffer): string {
  if (!isSafeFilename(filename)) {
    throw new Error("Invalid original filename");
  }
  const dest = path.join(getOriginalsDir(), filename);
  fs.writeFileSync(dest, buffer);
  return dest;
}

export function saveThumbFile(filename: string, buffer: Buffer): string {
  if (!isSafeFilename(filename)) {
    throw new Error("Invalid thumbnail filename");
  }
  const dest = path.join(getThumbsDir(), filename);
  fs.writeFileSync(dest, buffer);
  return dest;
}

export function resolveMediaPath(
  type: "originals" | "thumbs",
  filename: string
): string | null {
  if (!isSafeFilename(filename)) return null;
  const baseDir = type === "originals" ? getOriginalsDir() : getThumbsDir();
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  return resolved;
}

export function deleteStoredFiles(filename: string, thumbFilename: string): void {
  const originalPath = resolveMediaPath("originals", filename);
  if (originalPath) {
    try {
      fs.unlinkSync(originalPath);
    } catch {
      // Ignore if already removed
    }
  }
  const thumbPath = resolveMediaPath("thumbs", thumbFilename);
  if (thumbPath) {
    try {
      fs.unlinkSync(thumbPath);
    } catch {
      // Ignore if already removed
    }
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}
