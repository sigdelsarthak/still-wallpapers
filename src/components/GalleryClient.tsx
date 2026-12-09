"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Plus, Search, Shuffle, X } from "lucide-react";
import type {
  ArchiveStats,
  TagCount,
  Wallpaper,
  WallpaperListResponse,
} from "@/types/wallpaper";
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

export function GalleryClient({
  initialData,
  initialIsAdmin,
  initialTag = "",
}: GalleryClientProps) {
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>(initialData.items);
  const [tags, setTags] = useState<TagCount[]>(initialData.tags);
  const [stats, setStats] = useState<ArchiveStats>(initialData.stats);
  const [page, setPage] = useState<number>(initialData.page);
  const [hasMore, setHasMore] = useState<boolean>(initialData.hasMore);
  const [total, setTotal] = useState<number>(initialData.total);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [orientation, setOrientation] = useState<OrientationFilter>("all");
  const [selectedTag, setSelectedTag] = useState<string>(initialTag);
  const [sort, setSort] = useState<SortOption>("latest");
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);
  const colCount = useColumnCount();

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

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

  const fetchWallpapers = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const sp = new URLSearchParams();
        if (debouncedQuery) sp.set("q", debouncedQuery);
        if (selectedTag) sp.set("tag", selectedTag);
        if (orientation !== "all") sp.set("orientation", orientation);
        sp.set("sort", sort);
        sp.set("page", String(targetPage));
        sp.set("limit", "24");

        const res = await fetch(`/api/wallpapers?${sp.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as WallpaperListResponse;

        setWallpapers((prev) =>
          append ? [...prev, ...data.items] : data.items
        );
        setTags(data.tags);
        setStats(data.stats);
        setPage(data.page);
        setHasMore(data.hasMore);
        setTotal(data.total);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [debouncedQuery, orientation, selectedTag, sort]
  );

  // Refetch whenever filters or sort change
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    fetchWallpapers(1, false);
  }, [fetchWallpapers, shuffleSeed]);

  // Infinite scroll observer
  useEffect(() => {
    if (!hasMore || loading || loadingMore || sort === "random") return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          fetchWallpapers(page + 1, true);
        }
      },
      { rootMargin: "320px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchWallpapers, hasMore, loading, loadingMore, page, sort]);

  // Balanced masonry distribution (preserves visual left-to-right flow)
  const columns = useMemo(() => {
    const buckets: Array<{ items: Array<{ item: Wallpaper; index: number }>; height: number }> =
      Array.from({ length: colCount }, () => ({ items: [], height: 0 }));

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
    setDebouncedQuery("");
    setOrientation("all");
    setSelectedTag("");
    setSort("latest");
  };

  const handleDownloadTriggered = (id: string) => {
    setWallpapers((prev) =>
      prev.map((w) => (w.id === id ? { ...w, downloads: w.downloads + 1 } : w))
    );
    setStats((prev) => ({
      ...prev,
      totalDownloads: prev.totalDownloads + 1,
    }));
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/wallpapers/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setWallpapers((prev) => prev.filter((w) => w.id !== id));
    setTotal((prev) => Math.max(0, prev - 1));
    setLightboxIndex(null);
    fetchWallpapers(1, false);
  };

  const hasActiveFilter =
    Boolean(debouncedQuery) ||
    Boolean(selectedTag) ||
    orientation !== "all" ||
    sort !== "latest";

  return (
    <div className="flex min-h-screen flex-col">
      {/* Minimal sticky navigation */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#080809]/82 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1680px] flex-col gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Top row: wordmark, search, drop */}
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
                {formatBytes(stats.totalBytes)} local
              </span>
            </div>

            <div className="flex flex-1 items-center justify-end gap-2 sm:gap-2.5">
              {/* Quiet search field */}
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

              {/* Shuffle */}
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

              {/* Admin drop link */}
              <Link
                href="/drop"
                className="inline-flex items-center gap-1 rounded-[2px] border border-white/[0.12] bg-zinc-100 px-2.5 py-1.5 font-mono text-[11px] font-medium text-zinc-950 transition-colors hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>drop</span>
              </Link>
            </div>
          </div>

          {/* Second row: orientation filters, sort, tags */}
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

            {/* Tag strip */}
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
                      <span
                        className={`ml-1 text-[10px] ${
                          active ? "text-zinc-600" : "text-zinc-600"
                        }`}
                      >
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
              showing {total} {total === 1 ? "frame" : "frames"}
              {selectedTag ? ` in #${selectedTag}` : ""}
              {debouncedQuery ? ` for "${debouncedQuery}"` : ""}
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

        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse rounded-[3px] bg-white/[0.03] ring-1 ring-white/[0.05]"
                style={{
                  aspectRatio: i % 3 === 1 ? "9 / 16" : "16 / 10",
                }}
              />
            ))}
          </div>
        ) : wallpapers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[3px] border border-dashed border-white/[0.08] py-28 text-center">
            <p className="text-[15px] text-zinc-300">nothing in frame.</p>
            <p className="mt-1.5 font-mono text-[12px] text-zinc-500">
              {hasActiveFilter
                ? "no wallpapers match the current filter."
                : "drop your first wallpaper into your local Mac archive."}
            </p>
            <div className="mt-6 flex items-center gap-3">
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-[2px] border border-white/15 px-3.5 py-1.5 font-mono text-[12px] text-zinc-200 hover:border-white/30"
                >
                  clear filters
                </button>
              ) : (
                <Link
                  href="/drop"
                  className="rounded-[2px] bg-zinc-100 px-4 py-2 font-mono text-[12px] font-medium text-zinc-950 hover:bg-white"
                >
                  + drop wallpapers
                </Link>
              )}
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

        {/* Infinite scroll trigger */}
        <div ref={sentinelRef} className="flex justify-center py-10">
          {loadingMore && (
            <span className="font-mono text-[11px] text-zinc-500">
              loading more frames...
            </span>
          )}
          {!loading && !loadingMore && hasMore && sort === "random" && (
            <button
              type="button"
              onClick={() => setShuffleSeed((s) => s + 1)}
              className="rounded-[2px] border border-white/10 px-4 py-2 font-mono text-[11px] text-zinc-400 transition-colors hover:border-white/25 hover:text-zinc-100"
            >
              shuffle again
            </button>
          )}
        </div>
      </main>

      {/* Whisper-quiet footer */}
      <footer className="border-t border-white/[0.05] py-5">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2 px-4 font-mono text-[11px] text-zinc-600 sm:px-6 lg:px-8">
          <span>still. — stored locally on this mac</span>
          <span>
            {stats.totalDownloads}{" "}
            {stats.totalDownloads === 1 ? "save" : "saves"} · sqlite + local
            disk
          </span>
        </div>
      </footer>

      {/* Full-viewport lightbox preview */}
      {lightboxIndex !== null && wallpapers[lightboxIndex] && (
        <LightboxModal
          wallpapers={wallpapers}
          currentIndex={lightboxIndex}
          isAdmin={initialIsAdmin}
          onClose={() => setLightboxIndex(null)}
          onNavigate={(newIndex) => setLightboxIndex(newIndex)}
          onTagClick={(tag) => setSelectedTag(tag)}
          onDownloadTriggered={handleDownloadTriggered}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
