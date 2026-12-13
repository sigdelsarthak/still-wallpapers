"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Link2,
  Trash2,
  X,
} from "lucide-react";
import type { Wallpaper } from "@/types/wallpaper";
import { BASE_PATH, triggerFileDownload } from "@/lib/catalog";
import { formatAspectRatio, formatBytes } from "@/lib/format";

interface LightboxModalProps {
  wallpapers: Wallpaper[];
  currentIndex: number;
  isAdmin: boolean;
  onClose: () => void;
  onNavigate: (newIndex: number) => void;
  onTagClick: (tag: string) => void;
  onDownloadTriggered?: (id: string) => void;
  onDelete?: (id: string) => Promise<void>;
}

export function LightboxModal({
  wallpapers,
  currentIndex,
  isAdmin,
  onClose,
  onNavigate,
  onTagClick,
  onDownloadTriggered,
  onDelete,
}: LightboxModalProps) {
  const wallpaper = wallpapers[currentIndex];
  const [fullLoaded, setFullLoaded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedColor, setCopiedColor] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < wallpapers.length - 1;
  const isBrowserUpload = wallpaper?.id.startsWith("local-");

  useEffect(() => {
    setFullLoaded(false);
    setCopiedLink(false);
    setCopiedColor(false);
  }, [wallpaper?.id]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && hasPrev) {
        onNavigate(currentIndex - 1);
      } else if (e.key === "ArrowRight" && hasNext) {
        onNavigate(currentIndex + 1);
      } else if (
        (e.key === "d" || e.key === "D") &&
        !e.metaKey &&
        !e.ctrlKey &&
        wallpaper
      ) {
        onDownloadTriggered?.(wallpaper.id);
        triggerFileDownload(wallpaper.downloadUrl, wallpaper.filename);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    currentIndex,
    hasNext,
    hasPrev,
    onClose,
    onDownloadTriggered,
    onNavigate,
    wallpaper,
  ]);

  if (!wallpaper) return null;

  const copyShareUrl = async () => {
    const url = isBrowserUpload
      ? window.location.href
      : `${window.location.origin}${BASE_PATH}/w/${wallpaper.slug}/`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const copyColorHex = async () => {
    try {
      await navigator.clipboard.writeText(wallpaper.dominantColor);
      setCopiedColor(true);
      setTimeout(() => setCopiedColor(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDelete = async () => {
    if (!onDelete || deleting) return;
    const confirmed = window.confirm(
      `Remove "${wallpaper.title}" from your browser uploads?`
    );
    if (!confirmed) return;
    setDeleting(true);
    try {
      await onDelete(wallpaper.id);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#060607]/92 backdrop-blur-2xl"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between px-4 py-3 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-500">
          <span>
            {String(currentIndex + 1).padStart(2, "0")} /{" "}
            {String(wallpapers.length).padStart(2, "0")}
          </span>
          <span className="hidden text-zinc-700 sm:inline">·</span>
          <span className="hidden text-zinc-500 sm:inline">
            ← → browse · d save · esc close
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyShareUrl}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/10 bg-white/[0.03] px-2.5 py-1.5 font-mono text-[11px] text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-zinc-100" />
                <span>copied</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5" />
                <span>link</span>
              </>
            )}
          </button>

          {!isBrowserUpload && (
            <Link
              href={`/w/${wallpaper.slug}/`}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/10 bg-white/[0.03] px-2.5 py-1.5 font-mono text-[11px] text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
              title="Open standalone page"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">page</span>
            </Link>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="inline-flex items-center justify-center rounded-[2px] border border-white/10 bg-white/[0.03] p-1.5 text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 py-2 sm:px-14">
        {hasPrev && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate(currentIndex - 1);
            }}
            aria-label="Previous wallpaper"
            className="absolute left-3 z-10 hidden rounded-[2px] border border-white/10 bg-black/50 p-2 text-zinc-300 backdrop-blur-md transition-colors hover:border-white/30 hover:text-white sm:inline-flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <div
          className="relative flex max-h-full max-w-full items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          {!fullLoaded && (
            <img
              src={wallpaper.thumbUrl}
              alt={wallpaper.title}
              className="max-h-[calc(100vh-190px)] max-w-full rounded-[3px] object-contain ring-1 ring-white/10"
            />
          )}
          <img
            key={wallpaper.id}
            src={wallpaper.originalUrl}
            alt={wallpaper.title}
            onLoad={() => setFullLoaded(true)}
            className={`max-h-[calc(100vh-190px)] max-w-full rounded-[3px] object-contain shadow-2xl ring-1 ring-white/10 transition-opacity duration-300 ${
              fullLoaded
                ? "opacity-100"
                : "pointer-events-none absolute inset-0 opacity-0"
            }`}
          />
        </div>

        {hasNext && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate(currentIndex + 1);
            }}
            aria-label="Next wallpaper"
            className="absolute right-3 z-10 hidden rounded-[2px] border border-white/10 bg-black/50 p-2 text-zinc-300 backdrop-blur-md transition-colors hover:border-white/30 hover:text-white sm:inline-flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      <div
        className="border-t border-white/[0.08] bg-[#0a0a0c]/90 px-4 py-4 backdrop-blur-xl sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-[15px] font-normal tracking-[-0.015em] text-zinc-100">
                {wallpaper.title}
              </h2>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400">
                <span>
                  {wallpaper.width} × {wallpaper.height}
                </span>
                <span className="text-zinc-700">·</span>
                <span>{formatAspectRatio(wallpaper.width, wallpaper.height)}</span>
                <span className="text-zinc-700">·</span>
                <span>{formatBytes(wallpaper.fileSize)}</span>
                <span className="text-zinc-700">·</span>
                <span>{wallpaper.downloads} saves</span>
                <span className="text-zinc-700">·</span>
                <button
                  type="button"
                  onClick={copyColorHex}
                  title="Copy dominant color"
                  className="inline-flex items-center gap-1.5 text-zinc-400 transition-colors hover:text-zinc-100"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full ring-1 ring-white/20"
                    style={{ backgroundColor: wallpaper.dominantColor }}
                  />
                  <span>{copiedColor ? "copied" : wallpaper.dominantColor}</span>
                </button>
              </div>
            </div>

            {wallpaper.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {wallpaper.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      onTagClick(tag);
                      onClose();
                    }}
                    className="rounded-[2px] border border-white/[0.08] bg-white/[0.02] px-2 py-0.5 font-mono text-[11px] text-zinc-400 transition-colors hover:border-white/25 hover:text-zinc-100"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isAdmin && onDelete && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-red-500/25 bg-red-500/10 px-3 py-2 font-mono text-[12px] text-red-300 transition-colors hover:border-red-400/50 hover:bg-red-500/20 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{deleting ? "removing..." : "delete"}</span>
              </button>
            )}

            <a
              href={wallpaper.downloadUrl}
              download={wallpaper.filename}
              onClick={() => onDownloadTriggered?.(wallpaper.id)}
              className="inline-flex items-center gap-2 rounded-[2px] bg-zinc-100 px-4 py-2 font-mono text-[12px] font-medium text-zinc-950 transition-colors hover:bg-white"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              <span>download original</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
