import rawWallpapers from "@/data/wallpapers.json";
import type {
  ArchiveStats,
  Orientation,
  TagCount,
  Wallpaper,
} from "@/types/wallpaper";

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

const UPLOADS_KEY = "still_browser_uploads_v1";
const DOWNLOADS_KEY = "still_download_counts_v1";

interface RawWallpaper {
  id: string;
  slug: string;
  title: string;
  filename: string;
  thumbFilename: string;
  mimeType: string;
  width: number;
  height: number;
  fileSize: number;
  orientation: string;
  dominantColor: string;
  downloads: number;
  createdAt: string;
  tags: string[];
}

export function getStaticWallpapers(): Wallpaper[] {
  return (rawWallpapers as RawWallpaper[]).map((item) => ({
    ...item,
    orientation: item.orientation as Orientation,
    thumbUrl: `${BASE_PATH}/wallpapers/thumbs/${item.thumbFilename}`,
    originalUrl: `${BASE_PATH}/wallpapers/originals/${item.filename}`,
    downloadUrl: `${BASE_PATH}/wallpapers/originals/${item.filename}`,
  }));
}

export function getStaticWallpaperBySlug(slug: string): Wallpaper | undefined {
  return getStaticWallpapers().find((w) => w.slug === slug);
}

export function computeTags(items: Wallpaper[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const tag of item.tags) {
      const clean = tag.trim().toLowerCase();
      if (!clean) continue;
      counts.set(clean, (counts.get(clean) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function computeStats(items: Wallpaper[]): ArchiveStats {
  let totalDownloads = 0;
  let totalBytes = 0;
  for (const item of items) {
    totalDownloads += item.downloads;
    totalBytes += item.fileSize;
  }
  return {
    totalWallpapers: items.length,
    totalDownloads,
    totalBytes,
  };
}

export function loadBrowserUploads(): Wallpaper[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(UPLOADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Wallpaper[]) : [];
  } catch {
    return [];
  }
}

export function saveBrowserUploads(items: Wallpaper[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(UPLOADS_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function deleteBrowserUploadIfPresent(id: string): Wallpaper[] {
  const remaining = loadBrowserUploads().filter((item) => item.id !== id);
  saveBrowserUploads(remaining);
  return remaining;
}

export function loadDownloadCounts(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DOWNLOADS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, number>;
  } catch {
    return {};
  }
}

export function incrementDownloadCount(id: string): Record<string, number> {
  const counts = loadDownloadCounts();
  counts[id] = (counts[id] || 0) + 1;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DOWNLOADS_KEY, JSON.stringify(counts));
    } catch {
      // Ignore quota errors
    }
  }
  return counts;
}

export function triggerFileDownload(url: string, filename: string) {
  if (typeof document === "undefined") return;
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
