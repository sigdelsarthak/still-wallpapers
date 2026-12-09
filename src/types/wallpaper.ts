export type Orientation = "landscape" | "portrait" | "ultrawide";

export interface Wallpaper {
  id: string;
  slug: string;
  title: string;
  filename: string;
  thumbFilename: string;
  mimeType: string;
  width: number;
  height: number;
  fileSize: number;
  orientation: Orientation;
  dominantColor: string;
  downloads: number;
  createdAt: string;
  tags: string[];
  thumbUrl: string;
  originalUrl: string;
  downloadUrl: string;
}

export interface TagCount {
  name: string;
  count: number;
}

export interface ArchiveStats {
  totalWallpapers: number;
  totalDownloads: number;
  totalBytes: number;
}

export interface WallpaperListResponse {
  items: Wallpaper[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
  tags: TagCount[];
  stats: ArchiveStats;
}
