# still.

A quiet, curated minimalist wallpaper archive built with **Next.js (TypeScript) + Tailwind CSS**, statically exported for **GitHub Pages**.

**Live Demo:** https://sigdelsarthak.github.io/still-wallpapers/

## Features

- **Understated editorial UI:** Matte obsidian canvas, balanced masonry grid, dominant-color placeholders, instant search (`/`), orientation & tag filters, shuffle, and keyboard-driven lightbox preview (`←` `→` `D` `Esc`).
- **100% Static & Fast:** Pre-rendered HTML, static WebP thumbnails, and full-resolution originals in `public/wallpapers/` with zero backend dependencies.
- **Browser Drop Studio (`/drop`):** Drag and drop your own wallpapers directly in the browser to preview them live in the masonry grid.
- **Auto-Deployed via GitHub Actions:** Pushing to `main` automatically builds and publishes to GitHub Pages.

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Static Export Build

```bash
NEXT_PUBLIC_BASE_PATH=/still-wallpapers npm run build
```
