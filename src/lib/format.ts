export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function formatAspectRatio(width: number, height: number): string {
  if (!width || !height) return "—";
  const ratio = width / height;
  const known: Array<[number, string]> = [
    [21 / 9, "21:9"],
    [32 / 9, "32:9"],
    [16 / 9, "16:9"],
    [16 / 10, "16:10"],
    [3 / 2, "3:2"],
    [4 / 3, "4:3"],
    [1, "1:1"],
    [4 / 5, "4:5"],
    [2 / 3, "2:3"],
    [9 / 16, "9:16"],
    [9 / 19.5, "9:19.5"],
    [9 / 20, "9:20"],
  ];

  for (const [target, label] of known) {
    if (Math.abs(ratio - target) < 0.06) return label;
  }

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(width, height);
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  if (rw <= 25 && rh <= 25) return `${rw}:${rh}`;
  return `${ratio.toFixed(2)}:1`;
}

export function formatResolutionBadge(width: number, height: number): string {
  const maxDim = Math.max(width, height);
  if (maxDim >= 5120) return "5K";
  if (maxDim >= 3840) return "4K";
  if (maxDim >= 3440 && width / height >= 2) return "UWQHD";
  if (maxDim >= 2560) return "QHD";
  if (maxDim >= 1920) return "HD";
  return `${width}×${height}`;
}
