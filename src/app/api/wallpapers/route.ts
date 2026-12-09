import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  createWallpaper,
  getArchiveStats,
  getWallpaperBySlug,
  listTags,
  listWallpapers,
} from "@/lib/db";
import {
  cleanTitleFromFilename,
  getExtensionForMime,
  processWallpaperImage,
  slugifyTitle,
} from "@/lib/image";
import {
  deleteStoredFiles,
  saveOriginalFile,
  saveThumbFile,
} from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const q = sp.get("q") ?? undefined;
  const tag = sp.get("tag") ?? undefined;
  const orientation = sp.get("orientation") ?? undefined;
  const sortParam = sp.get("sort");
  const sort =
    sortParam === "popular" || sortParam === "random" ? sortParam : "latest";
  const page = Number.parseInt(sp.get("page") ?? "1", 10) || 1;
  const limit = Number.parseInt(sp.get("limit") ?? "24", 10) || 24;

  const result = listWallpapers({ q, tag, orientation, sort, page, limit });
  const tags = listTags();
  const stats = getArchiveStats();

  return NextResponse.json({
    ...result,
    tags,
    stats,
  });
}

export async function POST(request: NextRequest) {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "missing image file" },
        { status: 400 }
      );
    }

    const maxMb = Number.parseInt(process.env.MAX_UPLOAD_MB || "30", 10) || 30;
    const maxBytes = maxMb * 1024 * 1024;
    if (file.size === 0 || file.size > maxBytes) {
      return NextResponse.json(
        { error: `file must be between 1 byte and ${maxMb} MB` },
        { status: 400 }
      );
    }

    const ext = getExtensionForMime(file.type);
    if (!ext) {
      return NextResponse.json(
        { error: "unsupported format — use jpg, png, webp, or avif" },
        { status: 400 }
      );
    }

    const rawTitle = (formData.get("title") as string | null)?.trim() || "";
    const title = rawTitle || cleanTitleFromFilename(file.name) || "untitled";
    const rawTags = (formData.get("tags") as string | null) || "";
    const tags = rawTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const processed = await processWallpaperImage(buffer);

    const id = nanoid(10);
    const baseSlug = slugifyTitle(title);
    let slug = baseSlug;
    if (getWallpaperBySlug(slug)) {
      slug = `${baseSlug}-${id.slice(0, 5).toLowerCase()}`;
    }

    const filename = `${id}.${ext}`;
    const thumbFilename = `${id}.webp`;

    saveOriginalFile(filename, buffer);
    saveThumbFile(thumbFilename, processed.thumbBuffer);

    try {
      const created = createWallpaper({
        id,
        slug,
        title,
        filename,
        thumbFilename,
        mimeType: file.type,
        width: processed.width,
        height: processed.height,
        fileSize: buffer.length,
        orientation: processed.orientation,
        dominantColor: processed.dominantColor,
        tags,
      });

      return NextResponse.json({ wallpaper: created }, { status: 201 });
    } catch (dbErr) {
      deleteStoredFiles(filename, thumbFilename);
      throw dbErr;
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "failed to process wallpaper";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
