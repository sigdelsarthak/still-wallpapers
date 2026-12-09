import sharp from "sharp";
import type { Orientation } from "@/types/wallpaper";

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export function getExtensionForMime(mimeType: string): string | null {
  return ALLOWED_MIME_TYPES[mimeType.toLowerCase()] ?? null;
}

export function detectOrientation(width: number, height: number): Orientation {
  const ratio = width / height;
  if (ratio >= 2.05) return "ultrawide";
  if (ratio >= 1.0) return "landscape";
  return "portrait";
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

export interface ProcessedImage {
  width: number;
  height: number;
  orientation: Orientation;
  dominantColor: string;
  thumbBuffer: Buffer;
}

export async function processWallpaperImage(
  buffer: Buffer
): Promise<ProcessedImage> {
  const rotated = sharp(buffer).rotate();
  const metadata = await rotated.metadata();

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (width < 200 || height < 200) {
    throw new Error("Image must be at least 200×200 pixels.");
  }

  const orientation = detectOrientation(width, height);

  // Extract dominant color for seamless zero-jump placeholder
  const stats = await sharp(buffer)
    .rotate()
    .resize(32, 32, { fit: "cover" })
    .stats();
  const dominantColor = rgbToHex(
    stats.dominant.r,
    stats.dominant.g,
    stats.dominant.b
  );

  // Generate crisp WebP preview thumbnail for fast masonry browsing
  const thumbBuffer = await sharp(buffer)
    .rotate()
    .resize({ width: 760, withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer();

  return {
    width,
    height,
    orientation,
    dominantColor,
    thumbBuffer,
  };
}

export function slugifyTitle(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return cleaned || "frame";
}

export function cleanTitleFromFilename(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
