"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trash2, Upload } from "lucide-react";
import type { ArchiveStats, Orientation, Wallpaper } from "@/types/wallpaper";
import {
  computeStats,
  deleteBrowserUploadIfPresent,
  loadBrowserUploads,
  saveBrowserUploads,
} from "@/lib/catalog";
import { formatBytes } from "@/lib/format";

interface DropClientProps {
  staticWallpapers: Wallpaper[];
  staticStats: ArchiveStats;
}

function detectOrientation(w: number, h: number): Orientation {
  const ratio = w / Math.max(1, h);
  if (ratio >= 2.0) return "ultrawide";
  if (ratio < 0.9) return "portrait";
  return "landscape";
}

function readImageFile(file: File): Promise<{
  dataUrl: string;
  thumbUrl: string;
  width: number;
  height: number;
  dominantColor: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const width = img.naturalWidth;
        const height = img.naturalHeight;

        // Generate lightweight WebP/JPEG thumbnail & sample dominant color
        const maxThumb = 640;
        const scale = Math.min(1, maxThumb / Math.max(width, height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext("2d");
        let dominantColor = "#141416";
        let thumbUrl = dataUrl;
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          thumbUrl = canvas.toDataURL("image/jpeg", 0.78);
          try {
            const px = ctx.getImageData(
              Math.floor(canvas.width / 2),
              Math.floor(canvas.height / 2),
              1,
              1
            ).data;
            dominantColor = `#${[px[0], px[1], px[2]]
              .map((v) => v.toString(16).padStart(2, "0"))
              .join("")}`;
          } catch {
            // Ignore
          }
        }
        resolve({ dataUrl, thumbUrl, width, height, dominantColor });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function DropClient({ staticWallpapers }: DropClientProps) {
  const [uploads, setUploads] = useState<Wallpaper[]>([]);
  const [tagsInput, setTagsInput] = useState("minimal, custom");
  const [dragOver, setDragOver] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUploads(loadBrowserUploads());
  }, []);

  const allItems = [...uploads, ...staticWallpapers];
  const stats = computeStats(allItems);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setStatusMsg("processing...");

    const parsedTags = tagsInput
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const added: Wallpaper[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith("image/")) continue;
      try {
        const info = await readImageFile(file);
        const title = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
        const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        added.push({
          id,
          slug: id,
          title,
          filename: file.name,
          thumbFilename: file.name,
          mimeType: file.type,
          width: info.width,
          height: info.height,
          fileSize: file.size,
          orientation: detectOrientation(info.width, info.height),
          dominantColor: info.dominantColor,
          downloads: 0,
          createdAt: new Date().toISOString(),
          tags: parsedTags,
          thumbUrl: info.thumbUrl,
          originalUrl: info.thumbUrl,
          downloadUrl: info.dataUrl,
        });
      } catch {
        // Skip unreadable image
      }
    }

    if (added.length > 0) {
      const next = [...added, ...uploads];
      const ok = saveBrowserUploads(next);
      if (ok) {
        setUploads(next);
        setStatusMsg(
          `added ${added.length} ${added.length === 1 ? "frame" : "frames"} to your browser archive.`
        );
      } else {
        setStatusMsg(
          "browser storage full — try a smaller image or remove an older drop."
        );
      }
    } else {
      setStatusMsg("no valid image files selected.");
    }
  };

  const handleRemove = (id: string) => {
    const remaining = deleteBrowserUploadIfPresent(id);
    setUploads(remaining);
    setStatusMsg("removed from browser archive.");
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-white/[0.06] bg-[#080809]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-[12px] text-zinc-400 transition-colors hover:text-zinc-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>archive</span>
          </Link>
          <Link
            href="/"
            className="text-[17px] font-medium tracking-[-0.04em] text-zinc-100"
          >
            still<span className="text-zinc-500">.</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.06] pb-5">
          <div>
            <h1 className="text-[20px] font-normal tracking-[-0.02em] text-zinc-100">
              drop studio
            </h1>
            <p className="mt-1 font-mono text-[12px] text-zinc-500">
              drag &amp; drop wallpapers to preview and save them directly in your browser archive.
            </p>
          </div>
          <div className="font-mono text-[11px] text-zinc-500">
            {stats.totalWallpapers} total frames · {formatBytes(stats.totalBytes)}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col gap-1.5 sm:max-w-md">
            <label
              htmlFor="drop-tags"
              className="font-mono text-[11px] text-zinc-400"
            >
              tags for dropped frames (comma separated)
            </label>
            <input
              id="drop-tags"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="rounded-[2px] border border-white/[0.1] bg-white/[0.03] px-3 py-2 font-mono text-[12px] text-zinc-200 focus:border-white/30 focus:outline-none"
            />
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-[3px] border border-dashed px-6 py-16 text-center transition-colors ${
              dragOver
                ? "border-zinc-200 bg-white/[0.06]"
                : "border-white/[0.14] bg-white/[0.02] hover:border-white/30"
            }`}
          >
            <Upload className="h-5 w-5 text-zinc-400" />
            <p className="mt-3 text-[14px] text-zinc-200">
              drop images here or click to select
            </p>
            <p className="mt-1 font-mono text-[11px] text-zinc-500">
              auto-detects resolution, orientation, and dominant color
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>

          {statusMsg && (
            <p className="font-mono text-[12px] text-zinc-300">{statusMsg}</p>
          )}
        </div>

        {uploads.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-mono text-[12px] text-zinc-400">
              your browser drops ({uploads.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {uploads.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-[3px] border border-white/[0.08] bg-white/[0.02] p-2.5"
                >
                  <img
                    src={item.thumbUrl}
                    alt={item.title}
                    className="h-14 w-20 rounded-[2px] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] text-zinc-100">
                      {item.title}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500">
                      {item.width} × {item.height} · {item.orientation}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    aria-label="Remove wallpaper"
                    className="rounded-[2px] border border-red-500/20 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
