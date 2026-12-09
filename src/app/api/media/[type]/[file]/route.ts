import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveMediaPath } from "@/lib/storage";

export const runtime = "nodejs";

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ type: string; file: string }> }
) {
  const { type, file } = await context.params;
  if (type !== "originals" && type !== "thumbs") {
    return NextResponse.json({ error: "invalid media type" }, { status: 400 });
  }

  const filePath = resolveMediaPath(type, file);
  if (!filePath) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = EXT_TO_MIME[ext] || "application/octet-stream";
  const fileBuffer = fs.readFileSync(filePath);

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(fileBuffer.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
