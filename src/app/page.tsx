import { isAdminAuthenticated } from "@/lib/auth";
import { getArchiveStats, listTags, listWallpapers } from "@/lib/db";
import { GalleryClient } from "@/components/GalleryClient";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string }>;
}) {
  const sp = await searchParams;
  const initialTag = sp.tag?.trim().toLowerCase() || "";

  const list = listWallpapers({
    tag: initialTag || undefined,
    page: 1,
    limit: 24,
  });
  const tags = listTags();
  const stats = getArchiveStats();
  const isAdmin = await isAdminAuthenticated();

  return (
    <GalleryClient
      initialData={{ ...list, tags, stats }}
      initialIsAdmin={isAdmin}
      initialTag={initialTag}
    />
  );
}
