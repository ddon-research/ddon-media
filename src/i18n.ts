export type Locale = 'en' | 'ja';

export function detectInitialLocale(): Locale {
  try {
    const params = new URLSearchParams(window.location.search);
    const qLang = params.get('lang');
    if (qLang === 'ja' || qLang === 'en') {
      localStorage.setItem('ddon-locale', qLang);
      return qLang;
    }
    const stored = localStorage.getItem('ddon-locale');
    if (stored === 'ja' || stored === 'en') return stored;
    const navLang = navigator.languages?.[0] || navigator.language || '';
    if (/^ja\b/i.test(navLang)) return 'ja';
  } catch {}
  return 'en';
}

export const STRINGS = {
  en: {
    siteTitle: "Dragon's Dogma Online — Media & Art Archive",
    heroTitle: 'Media & Art Archive',
    heroSubtitle:
      'High-resolution artwork, press-release renders, screenshots, event visuals, and official trailers recovered across DDON web archives and community mirrors.',
    nav: {
      members: 'Members Site',
      news: 'Lestania News',
      manual: 'Play Manual',
      shop: 'Shop & Goods',
      starting: 'Starting Guide',
      netcafe: 'Net Cafe',
      media: 'Media',
      language: 'English',
    },
    tabs: {
      artwork: 'Artwork & Key Visuals',
      screenshots: 'Screenshots',
      events: 'Events & Notices',
      trailers: 'Trailers & Videos',
      all: 'All Images',
    },
    eras: {
      all: 'All Eras',
      prelaunch: 'Pre-Launch / Alpha & Beta (2015)',
      season1: 'Season 1 (2015–2016)',
      season2: 'Season 2 (2016–2017)',
      season3: 'Season 3 (2017–2019)',
      undated: 'Undated Archive',
    },
    tags: {
      world: 'World & Fields',
      characters: 'Characters & NPCs',
      vocations: 'Vocations & Skills',
      monsters: 'Monsters & Bosses',
      wallpapers: 'Wallpapers & Key Visuals',
      equipment: 'Equipment & Packages',
      collaborations: 'Collaborations',
      alpha_beta: 'Alpha & Beta Tests',
      player_gallery: 'Player Gallery',
      campaigns: 'Campaigns & Notices',
    },
    trailerCats: {
      all: 'All Videos',
      season_pv: 'Trailers & Season PVs',
      vocations: 'Vocations & Skills',
      collaborations: 'Collaborations',
      dev_reports: 'Dev Reports & Guides',
    },
    searchPlaceholder: 'Search titles, events, sources, paths...',
    sortLabel: 'Sort:',
    sortNewest: 'Newest First',
    sortOldest: 'Oldest First',
    sortRes: 'Highest Resolution',
    sourceAll: 'All Sources',
    clearFilters: 'Reset Filters',
    showing: (shown: number, total: number) => `Showing ${shown.toLocaleString()} of ${total.toLocaleString()} items`,
    loadMore: (rem: number) => `Load More (${rem.toLocaleString()} remaining)`,
    loading: 'Loading media archive catalog...',
    noResults: 'No items match the current filters.',
    statsBadge: (count: number, origMb: string, webpMb: string) =>
      `${count.toLocaleString()} unique items · ${origMb} MB originals → ${webpMb} MB WebP`,
    lightbox: {
      fit: 'Fit',
      zoom100: '100%',
      zoom200: '200%',
      download: 'Download Image',
      openSource: 'View Related Page / Archive',
      dimensions: 'Resolution',
      originalFile: 'Original Size / Format',
      compressedSize: 'WebP Size',
      era: 'Era / Date',
      source: 'Source Archive',
      path: 'Source Path',
      tags: 'Categories',
      closeHint: 'Esc to close · ← / → to navigate · Wheel to zoom',
    },
    trailerDuration: 'Duration',
    watchOnYt: 'Open on YouTube',
    footerNote:
      'Preserved by ddon-research from Internet Archive, 4Gamer.net press captures, Dengeki, Wiki mirrors, and official COG YouTube channels.',
  },
  ja: {
    siteTitle: 'ドラゴンズドグマ オンライン — メディア＆アートアーカイブ',
    heroTitle: 'メディア＆アートギャラリー',
    heroSubtitle:
      '公式ウェブアーカイブ、4Gamerプレスリリース、Wikiミラー、公式YouTubeから収集・高画質重複排除した『ドラゴンズドグマ オンライン』のキービジュアル、設定画、スクリーンショット、公式映像アーカイブです。',
    nav: {
      members: 'メンバーサイト',
      news: 'レスタニアニュース',
      manual: 'プレイマニュアル',
      shop: 'ショップ＆グッズ',
      starting: 'ゲームの始め方',
      netcafe: 'ネットカフェ',
      media: 'メディア',
      language: '日本語',
    },
    tabs: {
      artwork: 'アート・キービジュアル',
      screenshots: 'スクリーンショット',
      events: 'イベント・告知バナー',
      trailers: 'トレーラー・公式動画',
      all: 'すべての画像',
    },
    eras: {
      all: 'すべての時期',
      prelaunch: 'サービス開始前 / α・βテスト (2015)',
      season1: 'シーズン1 (2015–2016)',
      season2: 'シーズン2 (2016–2017)',
      season3: 'シーズン3 (2017–2019)',
      undated: '時期不明',
    },
    tags: {
      world: 'ワールド・フィールド',
      characters: 'キャラクター・NPC',
      vocations: 'ジョブ・スキル',
      monsters: 'モンスター・大型敵',
      wallpapers: '壁紙・キービジュアル',
      equipment: '装備・パッケージ',
      collaborations: 'コラボレーション',
      alpha_beta: 'α・βテスト',
      player_gallery: '覚者ギャラリー',
      campaigns: 'キャンペーン・告知',
    },
    trailerCats: {
      all: 'すべての動画',
      season_pv: 'PV・アップデート映像',
      vocations: 'ジョブ・スキル紹介',
      collaborations: 'コラボ映像',
      dev_reports: '開発レポート・解説',
    },
    searchPlaceholder: 'タイトル・出典・パスで検索...',
    sortLabel: '並び替え:',
    sortNewest: '新しい順',
    sortOldest: '古い順',
    sortRes: '解像度が高い順',
    sourceAll: 'すべての出典',
    clearFilters: '絞り込みをリセット',
    showing: (shown: number, total: number) => `${total.toLocaleString()}件中 ${shown.toLocaleString()}件を表示`,
    loadMore: (rem: number) => `もっと見る（残り ${rem.toLocaleString()}件）`,
    loading: 'アーカイブカタログを読み込み中...',
    noResults: '条件に一致するメディアが見つかりませんでした。',
    statsBadge: (count: number, origMb: string, webpMb: string) =>
      `収録点数 ${count.toLocaleString()}点 · 原版 ${origMb} MB → WebP ${webpMb} MB`,
    lightbox: {
      fit: '全体表示',
      zoom100: '100%',
      zoom200: '200%',
      download: '画像をダウンロード',
      openSource: '関連ページ / アーカイブを開く',
      dimensions: '解像度',
      originalFile: '原版サイズ / 形式',
      compressedSize: 'WebP 容量',
      era: '時期 / 日付',
      source: '出典アーカイブ',
      path: '収録パス',
      tags: 'カテゴリ',
      closeHint: 'Escで閉じる · ← / → で切替 · ホイールで拡大縮小',
    },
    trailerDuration: '再生時間',
    watchOnYt: 'YouTubeで見る',
    footerNote:
      'ddon-research による保存アーカイブ（Wayback Machine、4Gamerプレスリリース、各種コミュニティミラー、COG公式YouTubeチャンネルより構成）。',
  },
} as const;
