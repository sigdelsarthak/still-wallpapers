"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Plus, Search, Shuffle, X } from "lucide-react";
import type {
  Wallpaper,
  WallpaperListResponse,
} from "@/types/wallpaper";
import {
  computeStats,
  computeTags,
  deleteBrowserUploadIfPresent,
  incrementDownloadCount,
  loadBrowserUploads,
  loadDownloadCounts,
} from "@/lib/catalog";
import { formatBytes } from "@/lib/format";
import { WallpaperCard } from "./WallpaperCard";
import { LightboxModal } from "./LightboxModal";

interface GalleryClientProps {
  initialData: WallpaperListResponse;
  initialIsAdmin: boolean;
  initialTag?: string;
}

type OrientationFilter = "all" | "landscape" | "portrait" | "ultrawide";
type SortOption = "latest" | "popular" | "random";

function useColumnCount(): number {
  const [cols, setCols] = useState(3);

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      if (w >= 1536) setCols(4);
      else if (w >= 1024) setCols(3);
      else if (w >= 640) setCols(2);
      else setCols(1);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return cols;
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = seed + 1;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function GalleryClient({
  initialData,
  initialTag = "",
}: GalleryClientProps) {
  const [browserUploads, setBrowserUploads] = useState<Wallpaper[]>([]);
  const [downloadMap, setDownloadMap] = useState<Record<string, number>>({});

  const [query, setQuery] = useState("");
  const [orientation, setOrientation] = useState<OrientationFilter>("all");
  const [selectedTag, setSelectedTag] = useState<string>(initialTag);
  const [sort, setSort] = useState<SortOption>("latest");
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const colCount = useColumnCount();

  // Hydrate browser-local uploads, download counts, and ?tag= URL param on mount
  useEffect(() => {
    setBrowserUploads(loadBrowserUploads());
    setDownloadMap(loadDownloadCounts());
    const params = new URLSearchParams(window.location.search);
    const urlTag = params.get("tag")?.trim().toLowerCase();
    if (urlTag) setSelectedTag(urlTag);
  }, []);

  // Press "/" to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        lightboxIndex === null &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex]);

  // Combine curated static archive + any user-dropped browser wallpapers
  const allWallpapers = useMemo(() => {
    const merged = [...browserUploads, ...initialData.items];
    return merged.map((w) => ({
      ...w,
      downloads: w.downloads + (downloadMap[w.id] || 0),
    }));
  }, [browserUploads, downloadMap, initialData.items]);

  const tags = useMemo(() => computeTags(allWallpapers), [allWallpapers]);
  const stats = useMemo(() => computeStats(allWallpapers), [allWallpapers]);

  const wallpapers = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = allWallpapers.filter((item) => {
      if (orientation !== "all" && item.orientation !== orientation) {
        return false;
      }
      if (selectedTag && !item.tags.includes(selectedTag)) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.slug} ${item.tags.join(" ")} ${item.orientation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === "popular") {
      list = [...list].sort(
        (a, b) => b.downloads - a.downloads || b.createdAt.localeCompare(a.createdAt)
      );
    } else if (sort === "random") {
      list = seededShuffle(list, shuffleSeed);
    } else {
      list = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    return list;
  }, [allWallpapers, orientation, query, selectedTag, shuffleSeed, sort]);

  // Balanced masonry distribution
  const columns = useMemo(() => {
    const buckets: Array<{
      items: Array<{ item: Wallpaper; index: number }>;
      height: number;
    }> = Array.from({ length: colCount }, () => ({ items: [], height: 0 }));

    wallpapers.forEach((item, index) => {
      let shortest = buckets[0];
      for (let i = 1; i < buckets.length; i++) {
        if (buckets[i].height < shortest.height) {
          shortest = buckets[i];
        }
      }
      const relativeHeight = item.height / Math.max(item.width, 1);
      shortest.items.push({ item, index });
      shortest.height += relativeHeight + 0.08;
    });

    return buckets;
  }, [colCount, wallpapers]);

  const resetFilters = () => {
    setQuery("");
    setOrientation("all");
    setSelectedTag("");
    setSort("latest");
  };

  const handleDownloadTriggered = (id: string) => {
    const updated = incrementDownloadCount(id);
    setDownloadMap(updated);
  };

  const handleDelete = async (id: string) => {
    const remaining = deleteBrowserUploadIfPresent(id);
    setBrowserUploads(remaining);
    setLightboxIndex(null);
  };

  const hasActiveFilter =
    Boolean(query.trim()) ||
    Boolean(selectedTag) ||
    orientation !== "all" ||
    sort !== "latest";

  const activeLightboxItem =
    lightboxIndex !== null ? wallpapers[lightboxIndex] : null;
  const canDeleteActive =
    activeLightboxItem !== null &&
    browserUploads.some((u) => u.id === activeLightboxItem.id);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Minimal sticky navigation */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#080809]/82 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1680px] flex-col gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="text-[19px] font-medium tracking-[-0.04em] text-zinc-100 transition-opacity hover:opacity-80"
              >
                still<span className="text-zinc-500">.</span>
              </button>
              <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
                {stats.totalWallpapers}{" "}
                {stats.totalWallpapers === 1 ? "frame" : "frames"} ·{" "}
                {formatBytes(stats.totalBytes)}
              </span>
            </div>

            <div className="flex flex-1 items-center justify-end gap-2 sm:gap-2.5">
              <div className="relative w-full max-w-[230px] sm:max-w-[270px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="search archive..."
                  aria-label="Search wallpapers"
                  className="w-full rounded-[2px] border border-white/[0.08] bg-white/[0.025] py-1.5 pl-8 pr-7 font-mono text-[12px] text-zinc-200 placeholder:text-zinc-600 transition-colors focus:border-white/25 focus:bg-white/[0.04] focus:outline-none"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-[2px] border border-white/[0.08] px-1 font-mono text-[10px] text-zinc-600 sm:inline">
                    /
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSort("random");
                  setShuffleSeed((s) => s + 1);
                }}
                title="Shuffle order"
                className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
                  sort === "random"
                    ? "border-white/30 bg-white/10 text-zinc-100"
                    : "border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="hidden md:inline">shuffle</span>
              </button>

              <Link
                href="/drop/"
                className="inline-flex items-center gap-1 rounded-[2px] border border-white/[0.12] bg-zinc-100 px-2.5 py-1.5 font-mono text-[11px] font-medium text-zinc-950 transition-colors hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>drop</span>
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/[0.05] pt-2.5">
            <div className="flex items-center gap-1 font-mono text-[11px]">
              {(
                [
                  ["all", "all"],
                  ["landscape", "desktop"],
                  ["portrait", "mobile"],
                  ["ultrawide", "ultrawide"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setOrientation(value)}
                  className={`rounded-[2px] px-2 py-1 transition-colors ${
                    orientation === value
                      ? "bg-white/[0.1] text-zinc-100"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {label}
                </button>
              ))}

              <span className="mx-1.5 text-zinc-800">|</span>

              {(["latest", "popular"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSort(s)}
                  className={`rounded-[2px] px-2 py-1 transition-colors ${
                    sort === s
                      ? "bg-white/[0.1] text-zinc-100"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            {tags.length > 0 && (
              <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto py-0.5">
                {tags.map((t) => {
                  const active = selectedTag === t.name;
                  return (
                    <button
                      key={t.name}
                      type="button"
                      onClick={() =>
                        setSelectedTag((prev) =>
                          prev === t.name ? "" : t.name
                        )
                      }
                      className={`shrink-0 rounded-[2px] border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                        active
                          ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                          : "border-white/[0.07] bg-transparent text-zinc-500 hover:border-white/20 hover:text-zinc-200"
                      }`}
                    >
                      #{t.name}
                      <span className="ml-1 text-[10px] text-zinc-600">
                        {t.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main masonry canvas */}
      <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {hasActiveFilter && (
          <div className="mb-5 flex items-center justify-between font-mono text-[11px] text-zinc-500">
            <span>
              showing {wallpapers.length}{" "}
              {wallpapers.length === 1 ? "frame" : "frames"}
              {selectedTag ? ` in #${selectedTag}` : ""}
              {query.trim() ? ` for "${query.trim()}"` : ""}
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-zinc-400 underline decoration-zinc-700 underline-offset-4 transition-colors hover:text-zinc-100"
            >
              reset filters
            </button>
          </div>
        )}

        {wallpapers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[3px] border border-dashed border-white/[0.08] py-28 text-center">
            <p className="text-[15px] text-zinc-300">nothing in frame.</p>
            <p className="mt-1.5 font-mono text-[12px] text-zinc-500">
              no wallpapers match the current filter.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-[2px] border border-white/15 px-3.5 py-1.5 font-mono text-[12px] text-zinc-200 hover:border-white/30"
              >
                clear filters
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            {columns.map((col, colIdx) => (
              <div key={colIdx} className="flex flex-1 flex-col gap-3">
                {col.items.map(({ item, index }) => (
                  <WallpaperCard
                    key={item.id}
                    wallpaper={item}
                    onOpen={() => setLightboxIndex(index)}
                    onDownloadTriggered={handleDownloadTriggered}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </main>

      <footer className="border-t border-white/[0.05] py-5">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2 px-4 font-mono text-[11px] text-zinc-600 sm:px-6 lg:px-8">
          <span>still. — curated minimalist wallpaper archive</span>
          <span>
            {stats.totalDownloads}{" "}
            {stats.totalDownloads === 1 ? "save" : "saves"} · 4k &amp; ultrawide
          </span>
        </div>
      </footer>

      {lightboxIndex !== null && activeLightboxItem && (
        <LightboxModal
          wallpapers={wallpapers}
          currentIndex={lightboxIndex}
          isAdmin={canDeleteActive}
          onClose={() => setLightboxIndex(null)}
          onNavigate={(newIndex) => setLightboxIndex(newIndex)}
          onTagClick={(tag) => setSelectedTag(tag)}
          onDownloadTriggered={handleDownloadTriggered}
          onDelete={canDeleteActive ? handleDelete : undefined}
        />
      )}
    </div>
  );
}
