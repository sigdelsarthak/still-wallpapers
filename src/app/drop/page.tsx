import { computeStats, getStaticWallpapers } from "@/lib/catalog";
import { DropClient } from "@/components/DropClient";

export default function DropPage() {
  const items = getStaticWallpapers();
  const stats = computeStats(items);

  return <DropClient staticWallpapers={items} staticStats={stats} />;
}
