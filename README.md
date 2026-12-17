# ddon-media

Archival media gallery and official video vault for **Dragon's Dogma Online** (`https://ddon-research.github.io/ddon-media/`), built with **Bun**, **React**, and a Python perceptual-deduplication & WebP compression pipeline.

## Highlights

- **4,386 unique deduplicated web media items** selected from highest-resolution sources across:
  - `D:\ddon-web-archive.7z` & `D:\research\wayback-recover.7z` (`www.dd-on.jp`, `bimg.dd-on.jp`, `members.dd-on.jp`, `img.dd-on.jp`, `cp.dd-on.jp`, `netcafe.dd-on.jp`, `capcom-onlinegames.jp`)
  - 4Gamer.net DDON press releases (`4gamer-ddon.wacz`, 163 articles) & Dengeki / H1G Wiki mirrors
  - All recovered assets integrated into sibling `ddon-members`, `ddon-manual`, `ddon-shop`, `ddon-news`, `ddon-starting`, and `ddon-netcafe` archives
- **5,151 extracted DDON Client Assets** (`5,109` Season 3 lead UI assets + `42` Season 2-exclusive removed/revised UI textures & stitched maps decoded via `ddon-client-explorer`, covering loading screens, 386 world & dungeon maps, in-game news/spot/quest banners, tutorials, Arisen card backs & frames, vocation portraits/emblems/title screens, and 3,058 equipment/item/skill icons)
- **4 archival DDON Books & Magazine Scans (`269` pages, `67.4 MB` WebP)** with an interactive **Bookshelf & Spread/Single-Page Reader** (*Dragon's Dogma Online Rookie's Guide*, *The Art of DDON Season 1*, *The Art of DDON Season 2 — The Spirit Dragon's Kingdom*, and *Weekly Famitsu #1365*)
- **100 official `@cogmovie` YouTube trailers & Dev Reports** (`2015–2018`) + persistent **Season 1/2/3 Logo & Title Music player**
- **Two-pass SHA-256 + 64-bit `dHash` deduplication & WebP pipeline**: keeps originals in local gitignored `originals/` while serving compressed WebP (`~715 MB` total across `dist/`) safely inside GitHub Pages limits.
- **Archive & Media UX**: two-level *Season / Era × Media Type* matrix navigation, aspect-ratio-preserving *Justified* / *Cards* / compact *Icon Grid* layouts, full URL hash+query deep-linking (`#artwork?era=season2&item=...`, `#books?book=...&page=...`), JA/EN bilingual UI with browser language detection, and a keyboard-first Lightbox & Book Reader (`Zoom`, `Fullscreen`, thumbnail `Filmstrip` / `Pages` drawer, clickable filter tags, copy link, and blob-safe page/image download).

## Commands

```bash
bun install
bun run dev           # Local dev server (bun --hot src/index.html)
bun run build         # Static HTML bundle via Bun + public assets -> dist/
bun run ingest        # Rebuild originals/ + public/media/ + public/data/media.json
bun run ingest:client # Rebuild Season 3 client assets -> public/data/client.json
bun run ingest:s2     # Append Season 2-exclusive UI assets -> public/data/client.json
bun run ingest:books  # Compress & index E:\Documents\Books -> public/data/books.json
bun run trailers      # Rebuild public/data/trailers.json
```

## Related `ddon-research` Sites

- [Members Site (`ddon-members`)](https://ddon-research.github.io/ddon-members/)
- [Lestania News (`ddon-news`)](https://ddon-research.github.io/ddon-news/)
- [Play Manual (`ddon-manual`)](https://ddon-research.github.io/ddon-manual/)
- [Shop & Goods (`ddon-shop`)](https://ddon-research.github.io/ddon-shop/)
- [Starting Guide (`ddon-starting`)](https://ddon-research.github.io/ddon-starting/)
- [Official Net Cafe (`ddon-netcafe`)](https://ddon-research.github.io/ddon-netcafe/)
