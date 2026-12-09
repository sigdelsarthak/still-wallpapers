import sharp from "sharp";
import { nanoid } from "nanoid";
import { createWallpaper, getArchiveStats, getWallpaperBySlug } from "../src/lib/db";
import { processWallpaperImage, slugifyTitle } from "../src/lib/image";
import { saveOriginalFile, saveThumbFile } from "../src/lib/storage";

interface SeedSpec {
  title: string;
  width: number;
  height: number;
  tags: string[];
  grainStrength: number;
  svg: (w: number, h: number) => string;
}

const SEEDS: SeedSpec[] = [
  {
    title: "obsidian monolith",
    width: 3840,
    height: 2160,
    tags: ["dark", "minimal", "architecture", "monochrome"],
    grainStrength: 10,
    svg: (w, h) => `
      <svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#090a0d"/>
            <stop offset="55%" stop-color="#14161c"/>
            <stop offset="100%" stop-color="#060608"/>
          </linearGradient>
          <radialGradient id="halo" cx="50%" cy="44%" r="48%">
            <stop offset="0%" stop-color="#9aa4b8" stop-opacity="0.22"/>
            <stop offset="55%" stop-color="#3c4352" stop-opacity="0.08"/>
            <stop offset="100%" stop-color="#060608" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="slab" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#191b20"/>
            <stop offset="45%" stop-color="#0d0e11"/>
            <stop offset="100%" stop-color="#050507"/>
          </linearGradient>
          <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#e5e9f0" stop-opacity="0.55"/>
            <stop offset="70%" stop-color="#7c8596" stop-opacity="0.1"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#bg)"/>
        <rect width="${w}" height="${h}" fill="url(#halo)"/>
        <rect x="${w * 0.43}" y="${h * 0.16}" width="${w * 0.14}" height="${h * 0.84}" fill="url(#slab)"/>
        <rect x="${w * 0.43}" y="${h * 0.16}" width="3" height="${h * 0.84}" fill="url(#rim)"/>
        <rect x="${w * 0.43}" y="${h * 0.16}" width="${w * 0.14}" height="2" fill="#d8dee9" fill-opacity="0.35"/>
      </svg>
    `,
  },
  {
    title: "quiet eclipse",
    width: 1440,
    height: 3120,
    tags: ["dark", "minimal", "mobile", "abstract"],
    grainStrength: 9,
    svg: (w, h) => `
      <svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#060608"/>
            <stop offset="50%" stop-color="#101115"/>
            <stop offset="100%" stop-color="#050506"/>
          </linearGradient>
          <radialGradient id="corona" cx="50%" cy="41%" r="34%">
            <stop offset="68%" stop-color="#050507" stop-opacity="1"/>
            <stop offset="74%" stop-color="#d8dce6" stop-opacity="0.48"/>
            <stop offset="82%" stop-color="#5d6575" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#050507" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#bg)"/>
        <circle cx="${w * 0.5}" cy="${h * 0.41}" r="${w * 0.48}" fill="url(#corona)"/>
        <circle cx="${w * 0.5}" cy="${h * 0.415}" r="${w * 0.34}" fill="#070709"/>
      </svg>
    `,
  },
  {
    title: "dusk over concrete",
    width: 3840,
    height: 2160,
    tags: ["dusk", "minimal", "grain", "calm"],
    grainStrength: 13,
    svg: (w, h) => `
      <svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0e1117"/>
            <stop offset="46%" stop-color="#1e222b"/>
            <stop offset="67%" stop-color="#473c3c"/>
            <stop offset="74%" stop-color="#7c5647"/>
            <stop offset="78%" stop-color="#171618"/>
            <stop offset="100%" stop-color="#09090b"/>
          </linearGradient>
          <radialGradient id="glow" cx="62%" cy="72%" r="42%">
            <stop offset="0%" stop-color="#d49574" stop-opacity="0.34"/>
            <stop offset="55%" stop-color="#6e4a44" stop-opacity="0.12"/>
            <stop offset="100%" stop-color="#09090b" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#sky)"/>
        <rect width="${w}" height="${h}" fill="url(#glow)"/>
        <rect x="0" y="${h * 0.765}" width="${w}" height="2" fill="#e6baa0" fill-opacity="0.18"/>
      </svg>
    `,
  },
  {
    title: "nordic fog",
    width: 3440,
    height: 1440,
    tags: ["ultrawide", "fog", "minimal", "calm"],
    grainStrength: 11,
    svg: (w, h) => `
      <svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#171b1e"/>
            <stop offset="32%" stop-color="#2c3336"/>
            <stop offset="55%" stop-color="#4e585a"/>
            <stop offset="72%" stop-color="#22282a"/>
            <stop offset="100%" stop-color="#0c0f10"/>
          </linearGradient>
          <radialGradient id="veil" cx="35%" cy="48%" r="58%">
            <stop offset="0%" stop-color="#b8c4c4" stop-opacity="0.22"/>
            <stop offset="60%" stop-color="#5c696b" stop-opacity="0.08"/>
            <stop offset="100%" stop-color="#0c0f10" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#mist)"/>
        <rect width="${w}" height="${h}" fill="url(#veil)"/>
        <path d="M0 ${h * 0.68} Q ${w * 0.25} ${h * 0.56}, ${w * 0.52} ${h * 0.66} T ${w} ${h * 0.62} L ${w} ${h} L 0 ${h} Z" fill="#131719" fill-opacity="0.72"/>
        <path d="M0 ${h * 0.78} Q ${w * 0.35} ${h * 0.72}, ${w * 0.7} ${h * 0.8} T ${w} ${h * 0.76} L ${w} ${h} L 0 ${h} Z" fill="#0a0d0e" fill-opacity="0.9"/>
      </svg>
    `,
  },
  {
    title: "amber static",
    width: 1440,
    height: 3120,
    tags: ["warm", "grain", "mobile", "abstract"],
    grainStrength: 15,
    svg: (w, h) => `
      <svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="base" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#120b09"/>
            <stop offset="52%" stop-color="#241510"/>
            <stop offset="100%" stop-color="#090707"/>
          </linearGradient>
          <radialGradient id="ember1" cx="68%" cy="32%" r="55%">
            <stop offset="0%" stop-color="#c46d43" stop-opacity="0.48"/>
            <stop offset="48%" stop-color="#693421" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#090707" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="ember2" cx="24%" cy="72%" r="50%">
            <stop offset="0%" stop-color="#8a4b32" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="#090707" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#base)"/>
        <rect width="${w}" height="${h}" fill="url(#ember1)"/>
        <rect width="${w}" height="${h}" fill="url(#ember2)"/>
      </svg>
    `,
  },
  {
    title: "brutalist light",
    width: 3840,
    height: 2160,
    tags: ["architecture", "monochrome", "minimal", "light"],
    grainStrength: 11,
    svg: (w, h) => `
      <svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="wall" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#171719"/>
            <stop offset="100%" stop-color="#0a0a0c"/>
          </linearGradient>
          <linearGradient id="beam" x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stop-color="#f2f2ef" stop-opacity="0.34"/>
            <stop offset="55%" stop-color="#b4b4b0" stop-opacity="0.1"/>
            <stop offset="100%" stop-color="#0a0a0c" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#wall)"/>
        <polygon points="${w * 0.14},0 ${w * 0.36},0 ${w * 0.72},${h} ${w * 0.44},${h}" fill="url(#beam)"/>
        <polygon points="${w * 0.42},0 ${w * 0.51},0 ${w * 0.85},${h} ${w * 0.75},${h}" fill="url(#beam)" fill-opacity="0.6"/>
        <rect x="0" y="${h * 0.82}" width="${w}" height="${h * 0.18}" fill="#070708" fill-opacity="0.72"/>
      </svg>
    `,
  },
  {
    title: "midnight tide",
    width: 3440,
    height: 1440,
    tags: ["ultrawide", "dark", "calm", "night"],
    grainStrength: 10,
    svg: (w, h) => `
      <svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#06090e"/>
            <stop offset="54%" stop-color="#101c28"/>
            <stop offset="60%" stop-color="#1c2f3f"/>
            <stop offset="62%" stop-color="#0a131c"/>
            <stop offset="100%" stop-color="#05080c"/>
          </linearGradient>
          <radialGradient id="moon" cx="50%" cy="60%" r="36%">
            <stop offset="0%" stop-color="#8cb0c9" stop-opacity="0.28"/>
            <stop offset="55%" stop-color="#2c485e" stop-opacity="0.1"/>
            <stop offset="100%" stop-color="#05080c" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#night)"/>
        <rect width="${w}" height="${h}" fill="url(#moon)"/>
        <rect x="${w * 0.36}" y="${h * 0.61}" width="${w * 0.28}" height="2" fill="#a8c9de" fill-opacity="0.22"/>
      </svg>
    `,
  },
  {
    title: "silver grain",
    width: 1440,
    height: 3120,
    tags: ["monochrome", "grain", "mobile", "minimal"],
    grainStrength: 14,
    svg: (w, h) => `
      <svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#09090a"/>
            <stop offset="100%" stop-color="#121214"/>
          </linearGradient>
          <linearGradient id="stripe" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
            <stop offset="50%" stop-color="#e4e4e7" stop-opacity="0.26"/>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#bg)"/>
        <rect x="${w * 0.22}" y="0" width="${w * 0.56}" height="${h}" fill="url(#stripe)"/>
        <line x1="${w * 0.5}" y1="${h * 0.14}" x2="${w * 0.5}" y2="${h * 0.86}" stroke="#f4f4f5" stroke-opacity="0.18" stroke-width="2"/>
      </svg>
    `,
  },
];

async function addFilmGrain(
  baseBuffer: Buffer,
  width: number,
  height: number,
  strength: number
): Promise<Buffer> {
  // Generate low-cost tiled grain pattern and composite softly for authentic 35mm texture
  const tileSize = 256;
  const raw = Buffer.alloc(tileSize * tileSize * 4);
  for (let i = 0; i < tileSize * tileSize; i++) {
    const v = Math.floor(Math.random() * 255);
    raw[i * 4] = v;
    raw[i * 4 + 1] = v;
    raw[i * 4 + 2] = v;
    raw[i * 4 + 3] = Math.min(40, Math.max(4, strength));
  }

  const grainTile = await sharp(raw, {
    raw: { width: tileSize, height: tileSize, channels: 4 },
  })
    .png()
    .toBuffer();

  return sharp(baseBuffer)
    .composite([{ input: grainTile, tile: true, blend: "overlay" }])
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();
}

async function main() {
  const existing = getArchiveStats();
  if (existing.totalWallpapers > 0) {
    console.log(
      `Archive already has ${existing.totalWallpapers} wallpapers. Skipping seed.`
    );
    return;
  }

  console.log("Generating curated editorial starter wallpapers on your Mac...");

  for (const spec of SEEDS) {
    const svgBuffer = Buffer.from(spec.svg(spec.width, spec.height));
    const rendered = await sharp(svgBuffer).png().toBuffer();
    const finalBuffer = await addFilmGrain(
      rendered,
      spec.width,
      spec.height,
      spec.grainStrength
    );

    const processed = await processWallpaperImage(finalBuffer);
    const id = nanoid(10);
    let slug = slugifyTitle(spec.title);
    if (getWallpaperBySlug(slug)) {
      slug = `${slug}-${id.slice(0, 4).toLowerCase()}`;
    }

    const filename = `${id}.jpg`;
    const thumbFilename = `${id}.webp`;

    saveOriginalFile(filename, finalBuffer);
    saveThumbFile(thumbFilename, processed.thumbBuffer);

    createWallpaper({
      id,
      slug,
      title: spec.title,
      filename,
      thumbFilename,
      mimeType: "image/jpeg",
      width: processed.width,
      height: processed.height,
      fileSize: finalBuffer.length,
      orientation: processed.orientation,
      dominantColor: processed.dominantColor,
      tags: spec.tags,
    });

    console.log(
      `  ✓ ${spec.title} (${processed.width}×${processed.height}, ${processed.dominantColor})`
    );
  }

  console.log("Done! Starter archive is ready.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
