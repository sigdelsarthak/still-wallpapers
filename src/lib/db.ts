import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type {
  ArchiveStats,
  Orientation,
  TagCount,
  Wallpaper,
} from "@/types/wallpaper";

declare global {
  // eslint-disable-next-line no-var
  var __stillSqliteDb: Database.Database | undefined;
}

function getDbPath(): string {
  const configured = process.env.DB_PATH || "./data/wallpapers.db";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

function initSchema(db: Database.Database): void {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS wallpapers (
      id             TEXT PRIMARY KEY,
      slug           TEXT UNIQUE NOT NULL,
      title          TEXT NOT NULL,
      filename       TEXT NOT NULL,
      thumb_filename TEXT NOT NULL,
      mime_type      TEXT NOT NULL,
      width          INTEGER NOT NULL,
      height         INTEGER NOT NULL,
      file_size      INTEGER NOT NULL,
      orientation    TEXT NOT NULL,
      dominant_color TEXT NOT NULL DEFAULT '#141416',
      downloads      INTEGER NOT NULL DEFAULT 0,
      created_at     TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tags (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wallpaper_tags (
      wallpaper_id TEXT NOT NULL REFERENCES wallpapers(id) ON DELETE CASCADE,
      tag_id       INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (wallpaper_id, tag_id)
    );

    CREATE INDEX IF NOT EXISTS idx_wallpapers_created_at ON wallpapers(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_wallpapers_downloads ON wallpapers(downloads DESC);
    CREATE INDEX IF NOT EXISTS idx_wallpapers_orientation ON wallpapers(orientation);
    CREATE INDEX IF NOT EXISTS idx_tags_name ON tags(name);
  `);
}

export function getDb(): Database.Database {
  if (!globalThis.__stillSqliteDb) {
    const dbPath = getDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new Database(dbPath);
    initSchema(db);
    globalThis.__stillSqliteDb = db;
  }
  return globalThis.__stillSqliteDb;
}

interface WallpaperRow {
  id: string;
  slug: string;
  title: string;
  filename: string;
  thumb_filename: string;
  mime_type: string;
  width: number;
  height: number;
  file_size: number;
  orientation: Orientation;
  dominant_color: string;
  downloads: number;
  created_at: string;
  tags_csv: string | null;
}

function mapRow(row: WallpaperRow): Wallpaper {
  const tags = row.tags_csv
    ? row.tags_csv
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    filename: row.filename,
    thumbFilename: row.thumb_filename,
    mimeType: row.mime_type,
    width: row.width,
    height: row.height,
    fileSize: row.file_size,
    orientation: row.orientation,
    dominantColor: row.dominant_color,
    downloads: row.downloads,
    createdAt: row.created_at,
    tags,
    thumbUrl: `/api/media/thumbs/${row.thumb_filename}`,
    originalUrl: `/api/media/originals/${row.filename}`,
    downloadUrl: `/api/wallpapers/${row.id}/download`,
  };
}

export interface ListWallpapersParams {
  q?: string;
  tag?: string;
  orientation?: string;
  sort?: "latest" | "popular" | "random";
  page?: number;
  limit?: number;
}

export function listWallpapers(params: ListWallpapersParams = {}) {
  const db = getDb();
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(48, Math.max(1, params.limit ?? 24));
  const offset = (page - 1) * limit;

  const whereClauses: string[] = [];
  const bindValues: unknown[] = [];

  if (params.q && params.q.trim()) {
    const term = `%${params.q.trim().toLowerCase()}%`;
    whereClauses.push(`(
      LOWER(w.title) LIKE ?
      OR LOWER(w.slug) LIKE ?
      OR EXISTS (
        SELECT 1 FROM wallpaper_tags wt2
        JOIN tags t2 ON t2.id = wt2.tag_id
        WHERE wt2.wallpaper_id = w.id AND LOWER(t2.name) LIKE ?
      )
    )`);
    bindValues.push(term, term, term);
  }

  if (params.tag && params.tag.trim()) {
    whereClauses.push(`EXISTS (
      SELECT 1 FROM wallpaper_tags wt3
      JOIN tags t3 ON t3.id = wt3.tag_id
      WHERE wt3.wallpaper_id = w.id AND LOWER(t3.name) = ?
    )`);
    bindValues.push(params.tag.trim().toLowerCase());
  }

  if (
    params.orientation &&
    ["landscape", "portrait", "ultrawide"].includes(params.orientation)
  ) {
    whereClauses.push(`w.orientation = ?`);
    bindValues.push(params.orientation);
  }

  const whereSql =
    whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

  let orderSql = "ORDER BY w.created_at DESC, w.id DESC";
  if (params.sort === "popular") {
    orderSql = "ORDER BY w.downloads DESC, w.created_at DESC";
  } else if (params.sort === "random") {
    orderSql = "ORDER BY RANDOM()";
  }

  const countRow = db
    .prepare(`SELECT COUNT(*) as total FROM wallpapers w ${whereSql}`)
    .get(...bindValues) as { total: number };
  const total = countRow.total;

  const rows = db
    .prepare(
      `
      SELECT
        w.*,
        (
          SELECT GROUP_CONCAT(t.name, ',')
          FROM wallpaper_tags wt
          JOIN tags t ON t.id = wt.tag_id
          WHERE wt.wallpaper_id = w.id
        ) AS tags_csv
      FROM wallpapers w
      ${whereSql}
      ${orderSql}
      LIMIT ? OFFSET ?
      `
    )
    .all(...bindValues, limit, offset) as WallpaperRow[];

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items: rows.map(mapRow),
    total,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages,
  };
}

export function getWallpaperById(id: string): Wallpaper | null {
  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT
        w.*,
        (
          SELECT GROUP_CONCAT(t.name, ',')
          FROM wallpaper_tags wt
          JOIN tags t ON t.id = wt.tag_id
          WHERE wt.wallpaper_id = w.id
        ) AS tags_csv
      FROM wallpapers w
      WHERE w.id = ?
      `
    )
    .get(id) as WallpaperRow | undefined;

  return row ? mapRow(row) : null;
}

export function getWallpaperBySlug(slug: string): Wallpaper | null {
  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT
        w.*,
        (
          SELECT GROUP_CONCAT(t.name, ',')
          FROM wallpaper_tags wt
          JOIN tags t ON t.id = wt.tag_id
          WHERE wt.wallpaper_id = w.id
        ) AS tags_csv
      FROM wallpapers w
      WHERE w.slug = ?
      `
    )
    .get(slug) as WallpaperRow | undefined;

  return row ? mapRow(row) : null;
}

export interface CreateWallpaperInput {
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
  tags: string[];
}

export function createWallpaper(input: CreateWallpaperInput): Wallpaper {
  const db = getDb();
  const normalizedTags = Array.from(
    new Set(
      input.tags
        .map((t) =>
          t
            .trim()
            .toLowerCase()
            .replace(/^#+/, "")
            .replace(/[^a-z0-9-]/g, "")
        )
        .filter((t) => t.length > 0 && t.length <= 32)
    )
  );

  const insertTransaction = db.transaction(() => {
    db.prepare(
      `
      INSERT INTO wallpapers (
        id, slug, title, filename, thumb_filename, mime_type,
        width, height, file_size, orientation, dominant_color
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
    ).run(
      input.id,
      input.slug,
      input.title,
      input.filename,
      input.thumbFilename,
      input.mimeType,
      input.width,
      input.height,
      input.fileSize,
      input.orientation,
      input.dominantColor
    );

    const insertTag = db.prepare(
      `INSERT OR IGNORE INTO tags (name) VALUES (?)`
    );
    const selectTag = db.prepare(`SELECT id FROM tags WHERE name = ?`);
    const linkTag = db.prepare(
      `INSERT OR IGNORE INTO wallpaper_tags (wallpaper_id, tag_id) VALUES (?, ?)`
    );

    for (const tagName of normalizedTags) {
      insertTag.run(tagName);
      const tagRow = selectTag.get(tagName) as { id: number };
      linkTag.run(input.id, tagRow.id);
    }
  });

  insertTransaction();

  const created = getWallpaperById(input.id);
  if (!created) {
    throw new Error("Failed to read back created wallpaper");
  }
  return created;
}

export function deleteWallpaperRecord(id: string): Wallpaper | null {
  const db = getDb();
  const existing = getWallpaperById(id);
  if (!existing) return null;

  const delTx = db.transaction(() => {
    db.prepare(`DELETE FROM wallpapers WHERE id = ?`).run(id);
    db.prepare(
      `DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM wallpaper_tags)`
    ).run();
  });

  delTx();
  return existing;
}

export function incrementDownloads(id: string): void {
  const db = getDb();
  db.prepare(`UPDATE wallpapers SET downloads = downloads + 1 WHERE id = ?`).run(
    id
  );
}

export function listTags(): TagCount[] {
  const db = getDb();
  return db
    .prepare(
      `
      SELECT t.name, COUNT(wt.wallpaper_id) as count
      FROM tags t
      JOIN wallpaper_tags wt ON wt.tag_id = t.id
      GROUP BY t.id
      ORDER BY count DESC, t.name ASC
      `
    )
    .all() as TagCount[];
}

export function getArchiveStats(): ArchiveStats {
  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT
        COUNT(*) as totalWallpapers,
        COALESCE(SUM(downloads), 0) as totalDownloads,
        COALESCE(SUM(file_size), 0) as totalBytes
      FROM wallpapers
      `
    )
    .get() as ArchiveStats;
  return row;
}
