# still.

A quiet, curated wallpaper archive built with **Next.js (TypeScript) + Tailwind CSS**, backed by **SQLite** and **local Mac disk storage**.

## Features

- **Understated editorial UI:** Matte obsidian canvas, tactile film grain, balanced masonry grid, dominant-color placeholders (zero layout shift), and keyboard-driven lightbox preview (`←` `→` `D` `Esc`, `/` to search).
- **100% Local Mac Database & Storage:**
  - Metadata lives in a single SQLite file (`./data/wallpapers.db`).
  - Full-resolution originals live in `./storage/originals/`.
  - Auto-generated lightweight WebP thumbnails live in `./storage/thumbs/` via `sharp`.
- **Private `/drop` Studio:** Passcode-protected multi-file drag-and-drop uploader & archive manager.
- **GitHub-Ready:** `data/`, `storage/`, and `.env.local` are excluded in `.gitignore` so your repository stays fast and clean.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy environment config and choose your admin passcode
cp .env.example .env.local

# 3. (Optional) Generate 8 curated starter wallpapers locally
npm run seed

# 4. Run locally on your Mac
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to browse, and visit [http://localhost:3000/drop](http://localhost:3000/drop) to upload or delete wallpapers (default passcode in `.env.local` is `still`).

## Running in Production on Your Mac

```bash
npm run build
npm run start
```

### Sharing Publicly Later (Optional)

Keep all files and your database on your Mac while giving anyone a secure HTTPS URL using [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/):

```bash
brew install cloudflared
cloudflared tunnel --url http://localhost:3000
```

## Pushing to GitHub

```bash
git init
git add .
git commit -m "Initial commit: still. wallpaper archive"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

Your wallpapers (`storage/`) and SQLite database (`data/`) are automatically ignored by Git so they remain strictly on your Mac.
