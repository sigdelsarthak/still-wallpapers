import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getWallpaperBySlug } from "@/lib/db";
import { formatAspectRatio, formatBytes } from "@/lib/format";
import { DetailActions } from "@/components/DetailActions";

export const dynamic = "force-dynamic";

export default async function WallpaperDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const wallpaper = getWallpaperBySlug(slug);

  if (!wallpaper) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-white/[0.06] bg-[#080809]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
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

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-center overflow-hidden rounded-[3px] bg-[#0d0d0f] p-2 ring-1 ring-white/[0.08]">
          <img
            src={wallpaper.originalUrl}
            alt={wallpaper.title}
            className="max-h-[72vh] w-auto max-w-full rounded-[2px] object-contain"
          />
        </div>

        <div className="flex flex-col gap-4 border-t border-white/[0.07] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <h1 className="text-[20px] font-normal tracking-[-0.02em] text-zinc-100">
              {wallpaper.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] text-zinc-400">
              <span>
                {wallpaper.width} × {wallpaper.height}
              </span>
              <span className="text-zinc-700">·</span>
              <span>{formatAspectRatio(wallpaper.width, wallpaper.height)}</span>
              <span className="text-zinc-700">·</span>
              <span>{formatBytes(wallpaper.fileSize)}</span>
              <span className="text-zinc-700">·</span>
              <span>{wallpaper.orientation}</span>
              <span className="text-zinc-700">·</span>
              <span>{wallpaper.downloads} saves</span>
            </div>

            {wallpaper.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {wallpaper.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/?tag=${encodeURIComponent(tag)}`}
                    className="rounded-[2px] border border-white/[0.08] bg-white/[0.02] px-2 py-0.5 font-mono text-[11px] text-zinc-400 transition-colors hover:border-white/25 hover:text-zinc-100"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <DetailActions
            downloadUrl={wallpaper.downloadUrl}
            dominantColor={wallpaper.dominantColor}
          />
        </div>
      </main>
    </div>
  );
}
