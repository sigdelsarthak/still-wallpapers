import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getWallpaperById, incrementDownloads } from "@/lib/db";
import { resolveMediaPath } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const wallpaper = getWallpaperById(id);
  if (!wallpaper) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const filePath = resolveMediaPath("originals", wallpaper.filename);
  if (!filePath) {
    return NextResponse.json({ error: "file missing on disk" }, { status: 404 });
  }

  incrementDownloads(wallpaper.id);

  const ext = path.extname(wallpaper.filename) || ".jpg";
  const downloadFilename = `${wallpaper.slug}-${wallpaper.width}x${wallpaper.height}${ext}`;
  const fileBuffer = fs.readFileSync(filePath);

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": wallpaper.mimeType || "application/octet-stream",
      "Content-Length": String(fileBuffer.length),
      "Content-Disposition": `attachment; filename="${downloadFilename}"`,
      "Cache-Control": "no-store",
    },
  });
}
