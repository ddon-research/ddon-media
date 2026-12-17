# ddon-media

Archival media gallery and official video vault for **Dragon's Dogma Online** (`https://ddon-research.github.io/ddon-media/`), built with **Bun**, **React**, and a Python perceptual-deduplication & WebP compression pipeline.

## Highlights

- **4,386 unique deduplicated web media items** selected from highest-resolution sources across:
  - `D:\ddon-web-archive.7z` & `D:\research\wayback-recover.7z` (`www.dd-on.jp`, `bimg.dd-on.jp`, `members.dd-on.jp`, `img.dd-on.jp`, `cp.dd-on.jp`, `netcafe.dd-on.jp`, `capcom-onlinegames.jp`)
  - 4Gamer.net DDON press releases (`4gamer-ddon.wacz`, 163 articles) & Dengeki / H1G Wiki mirrors
  - All recovered assets integrated into sibling `ddon-members`, `ddon-manual`, `ddon-shop`, `ddon-news`, `ddon-starting`, and `ddon-netcafe` archives
- **5,109 extracted DDON v3.4 Client Assets** (`143` cropped loading screens, `370` stitched world & dungeon maps, `370` in-game news banners, `435` tutorials, `398` spot banners, `180` quest banners, `66` Arisen card backs & photo frames, `90` vocation portraits / emblems / title screens, and `3,057` equipment/item/skill icons)
- **100 official `@cogmovie` YouTube trailers & Dev Reports** (`2015–2018`)
- **Two-pass SHA-256 + 64-bit `dHash` deduplication & WebP pipeline**: keeps originals in local gitignored `originals/` (`1,121 MB` web + `816 MB` client) while serving high-quality WebP (`~641 MB` total across `public/`) safely inside GitHub Pages limits.
- **Archive & Media UX**: two-level *Season / Era × Media Type* matrix navigation, aspect-ratio-preserving *Justified* / *Cards* / compact *Icon Grid* layouts, full URL hash+query deep-linking (`#artwork?era=season2&item=...`), JA/EN bilingual UI with browser language detection, and a keyboard-first lightbox (`Zoom`, `Fullscreen`, thumbnail `Filmstrip`, clickable filter tags, copy link, and blob-safe image download).

## Commands

```bash
bun install
bun run dev           # Local dev server (bun --hot src/index.html)
bun run build         # Static HTML bundle via Bun + public assets -> dist/
bun run ingest        # Rebuild originals/ + public/media/ + public/data/media.json
bun run ingest:client # Rebuild originals/client/ + public/media/client/ + public/data/client.json
bun run trailers      # Rebuild public/data/trailers.json
```

## Related `ddon-research` Sites

- [Members Site (`ddon-members`)](https://ddon-research.github.io/ddon-members/)
- [Lestania News (`ddon-news`)](https://ddon-research.github.io/ddon-news/)
- [Play Manual (`ddon-manual`)](https://ddon-research.github.io/ddon-manual/)
- [Shop & Goods (`ddon-shop`)](https://ddon-research.github.io/ddon-shop/)
- [Starting Guide (`ddon-starting`)](https://ddon-research.github.io/ddon-starting/)
- [Official Net Cafe (`ddon-netcafe`)](https://ddon-research.github.io/ddon-netcafe/)
