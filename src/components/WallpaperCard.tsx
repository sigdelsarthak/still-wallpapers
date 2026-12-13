"use client";

import { useState } from "react";
import { ArrowDownToLine } from "lucide-react";
import type { Wallpaper } from "@/types/wallpaper";
import { formatResolutionBadge } from "@/lib/format";

interface WallpaperCardProps {
  wallpaper: Wallpaper;
  onOpen: (wallpaper: Wallpaper) => void;
  onDownloadTriggered?: (id: string) => void;
}

export function WallpaperCard({
  wallpaper,
  onOpen,
  onDownloadTriggered,
}: WallpaperCardProps) {
  const [loaded, setLoaded] = useState(false);

  const handleSaveClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation();
    onDownloadTriggered?.(wallpaper.id);
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(wallpaper)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(wallpaper);
        }
      }}
      className="group relative w-full overflow-hidden rounded-[3px] cursor-zoom-in focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
      style={{
        aspectRatio: `${wallpaper.width} / ${wallpaper.height}`,
        backgroundColor: wallpaper.dominantColor || "#121214",
      }}
    >
      {/* Thumbnail image with smooth fade-in */}
      <img
        src={wallpaper.thumbUrl}
        alt={wallpaper.title}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={`h-full w-full object-cover transition-all duration-500 ease-out group-hover:scale-[1.02] ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Hairline inner frame */}
      <div className="pointer-events-none absolute inset-0 rounded-[3px] ring-1 ring-inset ring-white/[0.06] transition-colors duration-300 group-hover:ring-white/[0.16]" />

      {/* Quiet hover veil */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      {/* Top-right resolution whisper */}
      <div className="pointer-events-none absolute right-2.5 top-2.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
        <span className="rounded-[2px] bg-black/55 px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-zinc-300 backdrop-blur-md">
          {formatResolutionBadge(wallpaper.width, wallpaper.height)}
        </span>
      </div>

      {/* Bottom hover metadata + direct save */}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 opacity-0 transition-all duration-300 translate-y-1 group-hover:translate-y-0 group-hover:opacity-100">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-normal tracking-[-0.01em] text-zinc-100">
            {wallpaper.title}
          </p>
          <p className="font-mono text-[10px] tracking-tight text-zinc-400">
            {wallpaper.width} × {wallpaper.height}
          </p>
        </div>

        <a
          href={wallpaper.downloadUrl}
          download={wallpaper.filename}
          onClick={handleSaveClick}
          title="Download full resolution"
          className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-white/15 bg-black/55 px-2.5 py-1 font-mono text-[11px] text-zinc-100 backdrop-blur-md transition-colors hover:border-white hover:bg-white hover:text-black"
        >
          <ArrowDownToLine className="h-3 w-3" />
          <span>save</span>
        </a>
      </div>
    </article>
  );
}
