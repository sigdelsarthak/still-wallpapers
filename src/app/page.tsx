import {
  computeStats,
  computeTags,
  getStaticWallpapers,
} from "@/lib/catalog";
import { GalleryClient } from "@/components/GalleryClient";

export default function HomePage() {
  const items = getStaticWallpapers();
  const tags = computeTags(items);
  const stats = computeStats(items);

  return (
    <GalleryClient
      initialData={{
        items,
        total: items.length,
        page: 1,
        limit: items.length,
        totalPages: 1,
        hasMore: false,
        tags,
        stats,
      }}
      initialIsAdmin={false}
    />
  );
}
