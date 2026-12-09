import { isAdminAuthenticated } from "@/lib/auth";
import { getArchiveStats, listWallpapers } from "@/lib/db";
import { getStorageRoot } from "@/lib/storage";
import { DropClient } from "@/components/DropClient";

export const dynamic = "force-dynamic";

export default async function DropPage() {
  const authenticated = await isAdminAuthenticated();
  const list = listWallpapers({ page: 1, limit: 48 });
  const stats = getArchiveStats();

  return (
    <DropClient
      initialAuthenticated={authenticated}
      initialWallpapers={list.items}
      initialStats={stats}
      storagePathDisplay={getStorageRoot()}
    />
  );
}
