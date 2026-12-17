# ddon-media

Archival media gallery and official video vault for **Dragon's Dogma Online** (`https://ddon-research.github.io/ddon-media/`), built with **Bun**, **React**, and a Python perceptual-deduplication & WebP compression pipeline.

## Highlights

- **4,386 unique deduplicated media items** selected from highest-resolution sources across:
  - `D:\ddon-web-archive.7z` & `D:\research\wayback-recover.7z` (`www.dd-on.jp`, `bimg.dd-on.jp`, `members.dd-on.jp`, `img.dd-on.jp`, `cp.dd-on.jp`, `netcafe.dd-on.jp`, `capcom-onlinegames.jp`)
  - 4Gamer.net DDON press releases (`4gamer-ddon.wacz`, 163 articles) & Dengeki / H1G Wiki mirrors
  - All recovered assets integrated into sibling `ddon-members`, `ddon-manual`, `ddon-shop`, `ddon-news`, `ddon-starting`, and `ddon-netcafe` archives
- **100 official `@cogmovie` YouTube trailers & Dev Reports** (`2015–2018`)
- **Two-pass SHA-256 + 64-bit `dHash` deduplication**: keeps the highest-resolution original (preferring PNG / full press releases over thumbnails) in a local gitignored `originals/` inventory (`1,121 MB`) while serving high-quality WebP (`q=88`, max `2560px`) + `440px` WebP thumbnails (`515 MB` total).
- **FFXIV-inspired showcase UI**: section tabs (*Artwork & Key Visuals*, *Screenshots*, *Events & Notices*, *Trailers & Videos*), topic chips, era filter, source filter, JA/EN bilingual UI with browser language detection, and a zoomable pan-and-drag lightbox with full metadata.

## Commands

```bash
bun install
bun run dev       # Local dev server (bun --hot src/index.html)
bun run build     # Static HTML bundle via Bun + public assets -> dist/
bun run ingest    # Rebuild originals/ + public/media/ + public/data/media.json
bun run trailers  # Rebuild public/data/trailers.json
```

## Related `ddon-research` Sites

- [Members Site (`ddon-members`)](https://ddon-research.github.io/ddon-members/)
- [Lestania News (`ddon-news`)](https://ddon-research.github.io/ddon-news/)
- [Play Manual (`ddon-manual`)](https://ddon-research.github.io/ddon-manual/)
- [Shop & Goods (`ddon-shop`)](https://ddon-research.github.io/ddon-shop/)
- [Starting Guide (`ddon-starting`)](https://ddon-research.github.io/ddon-starting/)
- [Official Net Cafe (`ddon-netcafe`)](https://ddon-research.github.io/ddon-netcafe/)
