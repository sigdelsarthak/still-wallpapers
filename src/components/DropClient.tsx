"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Lock,
  LogOut,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { ArchiveStats, Wallpaper } from "@/types/wallpaper";
import { formatBytes } from "@/lib/format";

interface DropClientProps {
  initialAuthenticated: boolean;
  initialWallpapers: Wallpaper[];
  initialStats: ArchiveStats;
  storagePathDisplay: string;
}

interface QueuedFile {
  localId: string;
  file: File;
  previewUrl: string;
  title: string;
  tags: string;
  status: "ready" | "uploading" | "done" | "error";
  error?: string;
}

function defaultTitle(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function DropClient({
  initialAuthenticated,
  initialWallpapers,
  initialStats,
  storagePathDisplay,
}: DropClientProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [wallpapers, setWallpapers] = useState<Wallpaper[]>(initialWallpapers);
  const [stats, setStats] = useState<ArchiveStats>(initialStats);
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [defaultTags, setDefaultTags] = useState("dark, minimal");
  const [dragging, setDragging] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setAuthError(data.error || "invalid passcode");
        return;
      }
      setAuthenticated(true);
      setPasscode("");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setAuthenticated(false);
  };

  const addFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) =>
      f.type.startsWith("image/")
    );
    if (incoming.length === 0) return;

    const newItems: QueuedFile[] = incoming.map((file) => ({
      localId: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      title: defaultTitle(file.name) || "untitled",
      tags: defaultTags,
      status: "ready",
    }));

    setQueue((prev) => [...prev, ...newItems]);
  };

  const removeQueueItem = (localId: string) => {
    setQueue((prev) => {
      const target = prev.find((q) => q.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.localId !== localId);
    });
  };

  const updateQueueItem = (
    localId: string,
    patch: Partial<Pick<QueuedFile, "title" | "tags">>
  ) => {
    setQueue((prev) =>
      prev.map((q) => (q.localId === localId ? { ...q, ...patch } : q))
    );
  };

  const refreshArchive = async () => {
    const res = await fetch("/api/wallpapers?limit=48", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setWallpapers(data.items);
    setStats(data.stats);
  };

  const publishAll = async () => {
    const pending = queue.filter(
      (q) => q.status === "ready" || q.status === "error"
    );
    if (pending.length === 0 || publishing) return;

    setPublishing(true);
    try {
      for (const item of pending) {
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? { ...q, status: "uploading", error: undefined }
              : q
          )
        );

        const form = new FormData();
        form.append("file", item.file);
        form.append("title", item.title.trim());
        form.append("tags", item.tags);

        const res = await fetch("/api/wallpapers", {
          method: "POST",
          body: form,
        });

        if (res.ok) {
          setQueue((prev) =>
            prev.map((q) =>
              q.localId === item.localId ? { ...q, status: "done" } : q
            )
          );
        } else {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          setQueue((prev) =>
            prev.map((q) =>
              q.localId === item.localId
                ? { ...q, status: "error", error: data.error || "upload failed" }
                : q
            )
          );
        }
      }

      await refreshArchive();
    } finally {
      setPublishing(false);
    }
  };

  const clearCompleted = () => {
    setQueue((prev) => {
      prev
        .filter((q) => q.status === "done")
        .forEach((q) => URL.revokeObjectURL(q.previewUrl));
      return prev.filter((q) => q.status !== "done");
    });
  };

  const handleDeleteExisting = async (w: Wallpaper) => {
    const ok = window.confirm(
      `Delete "${w.title}" from your Mac storage and SQLite DB?`
    );
    if (!ok) return;
    setDeletingId(w.id);
    try {
      const res = await fetch(`/api/wallpapers/${w.id}`, { method: "DELETE" });
      if (res.ok) {
        await refreshArchive();
      }
    } finally {
      setDeletingId(null);
    }
  };

  if (!authenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4">
        <div className="w-full max-w-sm rounded-[3px] border border-white/[0.08] bg-[#0d0d0f] p-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <Link
                href="/"
                className="text-[18px] font-medium tracking-[-0.04em] text-zinc-100"
              >
                still<span className="text-zinc-500">.</span>
                <span className="ml-1.5 font-mono text-[12px] font-normal text-zinc-500">
                  / drop
                </span>
              </Link>
              <p className="mt-1 font-mono text-[11px] text-zinc-500">
                local mac archive studio
              </p>
            </div>
            <Lock className="h-4 w-4 text-zinc-600" />
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label
                htmlFor="passcode"
                className="mb-1.5 block font-mono text-[11px] text-zinc-400"
              >
                passcode
              </label>
              <input
                id="passcode"
                type="password"
                autoFocus
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="enter passcode..."
                className="w-full rounded-[2px] border border-white/10 bg-[#080809] px-3 py-2 font-mono text-[13px] text-zinc-100 placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
              />
            </div>

            {authError && (
              <p className="font-mono text-[11px] text-red-400">{authError}</p>
            )}

            <button
              type="submit"
              disabled={authBusy || !passcode}
              className="w-full rounded-[2px] bg-zinc-100 py-2 font-mono text-[12px] font-medium text-zinc-950 transition-colors hover:bg-white disabled:opacity-40"
            >
              {authBusy ? "unlocking..." : "unlock studio"}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-4 font-mono text-[11px] text-zinc-600">
            <Link href="/" className="hover:text-zinc-300">
              ← back to archive
            </Link>
            <span>configured in .env.local</span>
          </div>
        </div>
      </div>
    );
  }

  const readyCount = queue.filter(
    (q) => q.status === "ready" || q.status === "error"
  ).length;
  const doneCount = queue.filter((q) => q.status === "done").length;

  return (
    <div className="min-h-screen">
      {/* Studio header */}
      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#080809]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-mono text-[12px] text-zinc-400 transition-colors hover:text-zinc-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>archive</span>
            </Link>
            <span className="text-zinc-800">|</span>
            <span className="text-[16px] font-medium tracking-[-0.04em] text-zinc-100">
              still<span className="text-zinc-500">.</span>
              <span className="ml-1 font-mono text-[12px] font-normal text-zinc-500">
                / drop
              </span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
              {stats.totalWallpapers} frames · {formatBytes(stats.totalBytes)}{" "}
              on disk
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/10 px-2.5 py-1.5 font-mono text-[11px] text-zinc-400 transition-colors hover:border-white/25 hover:text-zinc-100"
            >
              <LogOut className="h-3 w-3" />
              <span>lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6">
        {/* Dropzone section */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-[18px] font-normal tracking-[-0.02em] text-zinc-100">
                drop wallpapers
              </h1>
              <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                saved directly to <span className="text-zinc-400">{storagePathDisplay}</span> · auto-generates WebP thumbnails &amp; extracts color
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="default-tags"
                className="font-mono text-[11px] text-zinc-500"
              >
                default tags:
              </label>
              <input
                id="default-tags"
                type="text"
                value={defaultTags}
                onChange={(e) => setDefaultTags(e.target.value)}
                placeholder="dark, minimal, 4k"
                className="w-44 rounded-[2px] border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 font-mono text-[11px] text-zinc-200 focus:border-white/25 focus:outline-none"
              />
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-[3px] border border-dashed px-6 py-14 text-center transition-colors ${
              dragging
                ? "border-zinc-200 bg-white/[0.05]"
                : "border-white/[0.12] bg-white/[0.015] hover:border-white/25 hover:bg-white/[0.03]"
            }`}
          >
            <Upload className="mb-3 h-5 w-5 text-zinc-400" />
            <p className="text-[14px] text-zinc-200">
              drag images from Finder here, or click to browse
            </p>
            <p className="mt-1 font-mono text-[11px] text-zinc-500">
              jpg, png, webp, avif · full resolution preserved · up to 30 MB each
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
          </div>

          {/* Upload Queue */}
          {queue.length > 0 && (
            <div className="space-y-3 rounded-[3px] border border-white/[0.08] bg-[#0d0d0f] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                <span className="font-mono text-[11px] text-zinc-400">
                  queue · {queue.length}{" "}
                  {queue.length === 1 ? "file" : "files"}
                </span>
                <div className="flex items-center gap-2">
                  {doneCount > 0 && (
                    <button
                      type="button"
                      onClick={clearCompleted}
                      className="rounded-[2px] border border-white/10 px-2.5 py-1 font-mono text-[11px] text-zinc-400 hover:text-zinc-100"
                    >
                      clear published ({doneCount})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={publishAll}
                    disabled={publishing || readyCount === 0}
                    className="rounded-[2px] bg-zinc-100 px-3.5 py-1 font-mono text-[11px] font-medium text-zinc-950 transition-colors hover:bg-white disabled:opacity-40"
                  >
                    {publishing
                      ? "processing..."
                      : `publish ${readyCount} ${readyCount === 1 ? "frame" : "frames"}`}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {queue.map((item) => (
                  <div
                    key={item.localId}
                    className="flex flex-col gap-3 rounded-[2px] border border-white/[0.06] bg-[#09090b] p-3 sm:flex-row sm:items-center"
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.title}
                      className="h-16 w-24 shrink-0 rounded-[2px] object-cover ring-1 ring-white/10"
                    />

                    <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-mono text-[10px] text-zinc-500">
                          title
                        </label>
                        <input
                          type="text"
                          value={item.title}
                          disabled={item.status === "done" || item.status === "uploading"}
                          onChange={(e) =>
                            updateQueueItem(item.localId, {
                              title: e.target.value,
                            })
                          }
                          className="w-full rounded-[2px] border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[12px] text-zinc-200 focus:border-white/25 focus:outline-none disabled:opacity-50"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-mono text-[10px] text-zinc-500">
                          tags (comma separated)
                        </label>
                        <input
                          type="text"
                          value={item.tags}
                          disabled={item.status === "done" || item.status === "uploading"}
                          onChange={(e) =>
                            updateQueueItem(item.localId, {
                              tags: e.target.value,
                            })
                          }
                          className="w-full rounded-[2px] border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 font-mono text-[11px] text-zinc-200 focus:border-white/25 focus:outline-none disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                      <span className="font-mono text-[10px] text-zinc-500">
                        {formatBytes(item.file.size)}
                      </span>
                      <div className="flex items-center gap-2">
                        {item.status === "done" ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
                            <Check className="h-3.5 w-3.5" />
                            published
                          </span>
                        ) : item.status === "uploading" ? (
                          <span className="font-mono text-[11px] text-zinc-400">
                            saving...
                          </span>
                        ) : item.status === "error" ? (
                          <span className="font-mono text-[11px] text-red-400">
                            {item.error}
                          </span>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => removeQueueItem(item.localId)}
                          aria-label="Remove from queue"
                          className="p-1 text-zinc-500 hover:text-zinc-200"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Manage existing archive */}
        <section className="space-y-4 border-t border-white/[0.06] pt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-normal text-zinc-200">
              archive on this mac ({stats.totalWallpapers})
            </h2>
            <span className="font-mono text-[11px] text-zinc-500">
              {stats.totalDownloads} total saves
            </span>
          </div>

          {wallpapers.length === 0 ? (
            <p className="font-mono text-[12px] text-zinc-600">
              no wallpapers stored yet.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.05] rounded-[3px] border border-white/[0.07] bg-[#0b0b0d]">
              {wallpapers.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-4 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={w.thumbUrl}
                      alt={w.title}
                      className="h-11 w-16 shrink-0 rounded-[2px] object-cover ring-1 ring-white/10"
                      style={{ backgroundColor: w.dominantColor }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] text-zinc-200">
                        {w.title}
                      </p>
                      <p className="truncate font-mono text-[11px] text-zinc-500">
                        {w.width}×{w.height} · {formatBytes(w.fileSize)} ·{" "}
                        {w.downloads} saves
                        {w.tags.length > 0 ? ` · #${w.tags.join(" #")}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`/w/${w.slug}`}
                      className="rounded-[2px] border border-white/[0.08] p-1.5 text-zinc-400 transition-colors hover:border-white/25 hover:text-zinc-100"
                      title="View page"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      disabled={deletingId === w.id}
                      onClick={() => handleDeleteExisting(w)}
                      className="rounded-[2px] border border-white/[0.08] p-1.5 text-zinc-400 transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-40"
                      title="Delete from disk & database"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
