import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  deleteWallpaperRecord,
  getWallpaperById,
  getWallpaperBySlug,
} from "@/lib/db";
import { deleteStoredFiles } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const wallpaper = getWallpaperById(id) ?? getWallpaperBySlug(id);
  if (!wallpaper) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ wallpaper });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = deleteWallpaperRecord(id);
  if (!deleted) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  deleteStoredFiles(deleted.filename, deleted.thumbFilename);
  return NextResponse.json({ deleted: deleted.id });
}
