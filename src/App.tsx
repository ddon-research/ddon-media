import React, { useEffect, useMemo, useRef, useState } from 'react';
import { detectInitialLocale, Locale, SeasonTheme, STRINGS } from './i18n';
import { Navbar } from './components/Navbar';
import { Lightbox, MediaItem } from './components/Lightbox';
import { TrailerItem, TrailerModal } from './components/TrailerModal';
import { BookEntry, BookReader } from './components/BookReader';

const SEASON_ORDER: readonly SeasonTheme[] = ['season1', 'season2', 'season3'];
const SEASON_LOGOS: Record<SeasonTheme, string> = {
  season1: 'logo_s1.png',
  season2: 'logo_s2.png',
  season3: 'logo_s3.png',
};
const SEASON_AUDIO: Record<SeasonTheme, string> = {
  season1: 'title_s1.mp3',
  season2: 'title_s2.mp3',
  season3: 'title_s3.mp3',
};

type SectionTab = 'artwork' | 'screenshots' | 'events' | 'client' | 'books' | 'trailers' | 'all';
type SortMode = 'newest' | 'oldest' | 'resolution' | 'catalog';
type ViewMode = 'justified' | 'grid';

interface MediaCatalog {
  stats: {
    count: number;
    origBytes: number;
    webpFullBytes?: number;
    webpThumbBytes?: number;
    webpBytes?: number;
    subcategories?: Record<string, number>;
  };
  items: MediaItem[];
}

interface TrailerCatalog {
  count: number;
  items: TrailerItem[];
}

interface BookCatalog {
  stats: {
    bookCount: number;
    pageCount: number;
    webpBytes: number;
  };
  books: BookEntry[];
}

const PAGE_SIZE = 72;
const VALID_TABS: readonly SectionTab[] = ['artwork', 'screenshots', 'events', 'client', 'books', 'trailers', 'all'];

function getBaseUrl(): string {
  const p = window.location.pathname;
  return p === '/ddon-media' || p.startsWith('/ddon-media/') ? '/ddon-media/' : './';
}

interface ParsedHash {
  tab: SectionTab;
  era: string;
  tag: string;
  src: string;
  tcat: string;
  cat: string;
  q: string;
  view: ViewMode;
  itemId: string;
  videoId: string;
  bookId: string;
  bookPage: number;
}

function parseHashState(): ParsedHash {
  const raw = window.location.hash.replace(/^#/, '');
  const qIdx = raw.indexOf('?');
  const seg = (qIdx >= 0 ? raw.slice(0, qIdx) : raw).replace(/^\/+/, '').toLowerCase();
  const params = new URLSearchParams(qIdx >= 0 ? raw.slice(qIdx + 1) : '');
  const tab: SectionTab = (VALID_TABS as readonly string[]).includes(seg) ? (seg as SectionTab) : 'artwork';
  const view = params.get('view') === 'grid' ? 'grid' : 'justified';
  const pNum = parseInt(params.get('page') || '1', 10);
  return {
    tab,
    era: params.get('era') || 'all',
    tag: params.get('tag') || 'all',
    src: params.get('src') || 'all',
    tcat: params.get('tcat') || 'all',
    cat: params.get('cat') || 'all',
    q: params.get('q') || '',
    view,
    itemId: params.get('item') || '',
    videoId: params.get('video') || '',
    bookId: params.get('book') || '',
    bookPage: Number.isFinite(pNum) && pNum >= 1 ? pNum - 1 : 0,
  };
}

export const App: React.FC = () => {
  const baseUrl = useMemo(() => getBaseUrl(), []);
  const initialHash = useMemo(() => parseHashState(), []);

  const [locale, setLocale] = useState<Locale>(() => detectInitialLocale());
  const [tab, setTab] = useState<SectionTab>(initialHash.tab);
  const [eraFilter, setEraFilter] = useState<string>(initialHash.era);
  const [tagFilter, setTagFilter] = useState<string>(initialHash.tag);
  const [sourceFilter, setSourceFilter] = useState<string>(initialHash.src);
  const [trailerCatFilter, setTrailerCatFilter] = useState<string>(initialHash.tcat);
  const [clientCatFilter, setClientCatFilter] = useState<string>(initialHash.cat);
  const [search, setSearch] = useState<string>(initialHash.q);
  const [viewMode, setViewMode] = useState<ViewMode>(initialHash.view);
  const [sort, setSort] = useState<SortMode>(() => (initialHash.tab === 'client' ? 'catalog' : 'newest'));
  const [limit, setLimit] = useState<number>(PAGE_SIZE);

  const [mediaCatalog, setMediaCatalog] = useState<MediaCatalog | null>(null);
  const [clientCatalog, setClientCatalog] = useState<MediaCatalog | null>(null);
  const [clientLoading, setClientLoading] = useState<boolean>(false);
  const [bookCatalog, setBookCatalog] = useState<BookCatalog | null>(null);
  const [bookLoading, setBookLoading] = useState<boolean>(false);
  const [trailerCatalog, setTrailerCatalog] = useState<TrailerCatalog | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [activeTrailer, setActiveTrailer] = useState<TrailerItem | null>(null);
  const [activeBook, setActiveBook] = useState<BookEntry | null>(null);
  const [activeBookPage, setActiveBookPage] = useState<number>(initialHash.bookPage);
  const [pendingItemId, setPendingItemId] = useState<string>(initialHash.itemId);
  const [pendingVideoId, setPendingVideoId] = useState<string>(initialHash.videoId);
  const [pendingBookId, setPendingBookId] = useState<string>(initialHash.bookId);
  const [pendingBookPage, setPendingBookPage] = useState<number>(initialHash.bookPage);
  const [showTopBtn, setShowTopBtn] = useState(false);

  const [seasonTheme, setSeasonTheme] = useState<SeasonTheme>('season3');
  const [bgmPlaying, setBgmPlaying] = useState(false);
  const [bgmMuted, setBgmMuted] = useState(false);
  const [bgmVolume, setBgmVolume] = useState(0.45);
  const [bgmCollapsed, setBgmCollapsed] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const userPausedRef = useRef(false);
  const wasPlayingBeforeTrailerRef = useRef(false);

  const t = STRINGS[locale];

  useEffect(() => {
    document.title = t.siteTitle;
    document.documentElement.lang = locale;
  }, [locale, t.siteTitle]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = bgmMuted ? 0 : bgmVolume;
  }, [bgmVolume, bgmMuted]);

  // Attempt immediate autoplay on load; if browser blocks unmuted autoplay, unlock on first user interaction
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = bgmMuted ? 0 : bgmVolume;

    let unlocked = false;
    const cleanup = () => {
      window.removeEventListener('pointerdown', onInteract);
      window.removeEventListener('keydown', onInteract);
    };
    const tryStart = () => {
      if (userPausedRef.current || unlocked) return;
      audio.play().then(
        () => {
          unlocked = true;
          setBgmPlaying(true);
          cleanup();
        },
        () => {
          setBgmPlaying(false);
        },
      );
    };
    const onInteract = () => {
      if (!userPausedRef.current) tryStart();
    };

    tryStart();
    window.addEventListener('pointerdown', onInteract, { passive: true });
    window.addEventListener('keydown', onInteract, { passive: true });
    return cleanup;
  }, []);

  const prevSeasonRef = useRef<SeasonTheme>(seasonTheme);
  useEffect(() => {
    if (prevSeasonRef.current === seasonTheme) return;
    prevSeasonRef.current = seasonTheme;
    const audio = audioRef.current;
    if (!audio) return;
    audio.load();
    if (!userPausedRef.current) {
      audio.play().then(
        () => setBgmPlaying(true),
        () => setBgmPlaying(false),
      );
    }
  }, [seasonTheme]);

  const toggleBgm = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (bgmPlaying) {
      userPausedRef.current = true;
      audio.pause();
      setBgmPlaying(false);
    } else {
      userPausedRef.current = false;
      audio.volume = bgmMuted ? 0 : bgmVolume;
      audio.play().then(
        () => setBgmPlaying(true),
        () => setBgmPlaying(false),
      );
    }
  };

  const selectSeasonTheme = (next: SeasonTheme) => {
    setSeasonTheme(next);
  };

  const cycleSeason = (delta: number) => {
    const idx = SEASON_ORDER.indexOf(seasonTheme);
    const next = SEASON_ORDER[(idx + delta + SEASON_ORDER.length) % SEASON_ORDER.length];
    selectSeasonTheme(next);
  };

  const openTrailer = (tr: TrailerItem) => {
    wasPlayingBeforeTrailerRef.current = bgmPlaying;
    if (bgmPlaying && audioRef.current) {
      audioRef.current.pause();
      setBgmPlaying(false);
    }
    setActiveTrailer(tr);
  };

  const closeTrailer = () => {
    setActiveTrailer(null);
    const audio = audioRef.current;
    if (audio && wasPlayingBeforeTrailerRef.current && !userPausedRef.current) {
      audio.play().then(
        () => setBgmPlaying(true),
        () => setBgmPlaying(false),
      );
    }
    wasPlayingBeforeTrailerRef.current = false;
  };

  useEffect(() => {
    fetch(`${baseUrl}data/media.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setMediaCatalog)
      .catch(() => {});
    fetch(`${baseUrl}data/trailers.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setTrailerCatalog)
      .catch(() => {});
  }, [baseUrl]);

  useEffect(() => {
    if (clientCatalog || clientLoading) return;
    const load = () => {
      setClientLoading(true);
      fetch(`${baseUrl}data/client.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) setClientCatalog(data);
        })
        .catch(() => {})
        .finally(() => setClientLoading(false));
    };
    if (tab === 'client') {
      load();
      return;
    }
    const timer = window.setTimeout(load, 500);
    return () => window.clearTimeout(timer);
  }, [baseUrl, tab, clientCatalog, clientLoading]);

  useEffect(() => {
    if (bookCatalog || bookLoading) return;
    const load = () => {
      setBookLoading(true);
      fetch(`${baseUrl}data/books.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) setBookCatalog(data);
        })
        .catch(() => {})
        .finally(() => setBookLoading(false));
    };
    if (tab === 'books') {
      load();
      return;
    }
    const timer = window.setTimeout(load, 800);
    return () => window.clearTimeout(timer);
  }, [baseUrl, tab, bookCatalog, bookLoading]);

  useEffect(() => {
    const onHash = () => {
      const st = parseHashState();
      setTab(st.tab);
      setEraFilter(st.era);
      setTagFilter(st.tag);
      setSourceFilter(st.src);
      setTrailerCatFilter(st.tcat);
      setClientCatFilter(st.cat);
      setSearch(st.q);
      setViewMode(st.view);
      if (st.itemId) setPendingItemId(st.itemId);
      else setActiveIndex(null);
      if (st.videoId) setPendingVideoId(st.videoId);
      else setActiveTrailer(null);
      if (st.bookId) {
        setPendingBookId(st.bookId);
        setPendingBookPage(st.bookPage);
      } else {
        setActiveBook(null);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onScroll = () => setShowTopBtn(window.scrollY > 450);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleChangeLocale = (next: Locale) => {
    setLocale(next);
    try {
      localStorage.setItem('ddon-locale', next);
    } catch {}
  };

  const selectTab = (next: SectionTab) => {
    setTab(next);
    setSort((prev) => (next === 'client' ? 'catalog' : prev === 'catalog' ? 'newest' : prev));
    setLimit(PAGE_SIZE);
    setActiveIndex(null);
    setPendingItemId('');
    setPendingVideoId('');
  };

  const availableSources = useMemo(() => {
    if (!mediaCatalog) return [];
    const set = new Set<string>();
    for (const it of mediaCatalog.items) set.add(it.source);
    return [...set].sort();
  }, [mediaCatalog]);

  const tabCounts = useMemo(() => {
    const c = {
      artwork: 0,
      screenshots: 0,
      events: 0,
      client: clientCatalog?.stats.count || 0,
      books: bookCatalog?.stats.bookCount || 0,
      all: 0,
      trailers: trailerCatalog?.count || 0,
    };
    if (!mediaCatalog) return c;
    c.all = mediaCatalog.items.length;
    for (const it of mediaCatalog.items) {
      if (it.section !== 'client') {
        c[it.section] = (c[it.section] || 0) + 1;
      }
    }
    return c;
  }, [mediaCatalog, clientCatalog, bookCatalog, trailerCatalog]);

  const clientSubCounts = useMemo(() => {
    const m: Record<string, number> = { all: clientCatalog?.items.length || 0 };
    if (!clientCatalog) return m;
    for (const it of clientCatalog.items) {
      const sub = it.subcategory || 'other';
      m[sub] = (m[sub] || 0) + 1;
    }
    return m;
  }, [clientCatalog]);

  const filteredImages = useMemo(() => {
    if (tab === 'trailers') return [];
    if (tab === 'client') {
      if (!clientCatalog) return [];
      const q = search.trim().toLowerCase();
      const out = clientCatalog.items.filter((it) => {
        if (clientCatFilter !== 'all' && it.subcategory !== clientCatFilter) return false;
        if (q) {
          const hay = `${it.titleJa} ${it.titleEn} ${it.subcategory || ''} ${it.origPath}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      if (sort === 'resolution') {
        return [...out].sort((a, b) => b.origWidth * b.origHeight - a.origWidth * a.origHeight);
      }
      return out;
    }
    if (!mediaCatalog) return [];
    const q = search.trim().toLowerCase();
    const out = mediaCatalog.items.filter((it) => {
      if (tab !== 'all' && it.section !== tab) return false;
      if (eraFilter !== 'all' && it.era !== eraFilter) return false;
      if (tagFilter !== 'all' && !it.tags.includes(tagFilter)) return false;
      if (sourceFilter !== 'all' && it.source !== sourceFilter) return false;
      if (q) {
        const hay = `${it.titleJa} ${it.titleEn} ${it.source} ${it.origPath} ${it.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const sorted = [...out];
    if (sort === 'newest' || sort === 'catalog') {
      sorted.sort((a, b) => (b.date || '0000').localeCompare(a.date || '0000') || b.origWidth * b.origHeight - a.origWidth * a.origHeight);
    } else if (sort === 'oldest') {
      sorted.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || b.origWidth * b.origHeight - a.origWidth * a.origHeight);
    } else {
      sorted.sort((a, b) => b.origWidth * b.origHeight - a.origWidth * a.origHeight);
    }
    return sorted;
  }, [mediaCatalog, clientCatalog, tab, eraFilter, tagFilter, sourceFilter, clientCatFilter, search, sort]);

  const filteredTrailers = useMemo(() => {
    if (!trailerCatalog || tab !== 'trailers') return [];
    const q = search.trim().toLowerCase();
    return trailerCatalog.items.filter((tr) => {
      if (eraFilter !== 'all' && tr.era !== eraFilter) return false;
      if (trailerCatFilter !== 'all' && tr.category !== trailerCatFilter) return false;
      if (q) {
        const hay = `${tr.titleJa} ${tr.titleEn} ${tr.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trailerCatalog, tab, eraFilter, trailerCatFilter, search]);

  const filteredBooks = useMemo(() => {
    if (!bookCatalog || tab !== 'books') return [];
    const q = search.trim().toLowerCase();
    return bookCatalog.books.filter((bk) => {
      if (eraFilter !== 'all' && bk.era !== eraFilter) return false;
      if (q) {
        const hay = `${bk.titleJa} ${bk.titleEn} ${bk.subtitleJa} ${bk.subtitleEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookCatalog, tab, eraFilter, search]);

  // Resolve deep-linked Lightbox item, trailer & book reader once catalogs load
  useEffect(() => {
    if (!pendingItemId || !filteredImages.length) return;
    const idx = filteredImages.findIndex((it) => it.id === pendingItemId);
    if (idx >= 0) {
      setActiveIndex(idx);
      setPendingItemId('');
    }
  }, [pendingItemId, filteredImages]);

  useEffect(() => {
    if (!pendingVideoId || !trailerCatalog) return;
    const tr = trailerCatalog.items.find((x) => x.id === pendingVideoId);
    if (tr) {
      setActiveTrailer(tr);
      setPendingVideoId('');
    }
  }, [pendingVideoId, trailerCatalog]);

  useEffect(() => {
    if (!pendingBookId || !bookCatalog) return;
    const bk = bookCatalog.books.find((x) => x.id === pendingBookId);
    if (bk) {
      setActiveBook(bk);
      setActiveBookPage(Math.max(0, Math.min(bk.pages.length - 1, pendingBookPage)));
      setPendingBookId('');
    }
  }, [pendingBookId, pendingBookPage, bookCatalog]);

  // Sync current filter + active modal state to URL hash
  useEffect(() => {
    const p = new URLSearchParams();
    if (tab !== 'client' && eraFilter !== 'all') p.set('era', eraFilter);
    if (tab !== 'client' && tab !== 'trailers' && tab !== 'books' && tagFilter !== 'all') p.set('tag', tagFilter);
    if (tab !== 'client' && tab !== 'trailers' && tab !== 'books' && sourceFilter !== 'all') p.set('src', sourceFilter);
    if (tab === 'trailers' && trailerCatFilter !== 'all') p.set('tcat', trailerCatFilter);
    if (tab === 'client' && clientCatFilter !== 'all') p.set('cat', clientCatFilter);
    if (search.trim()) p.set('q', search.trim());
    if (viewMode === 'grid') p.set('view', 'grid');
    const currentItem = activeIndex !== null ? filteredImages[activeIndex] : null;
    if (currentItem) p.set('item', currentItem.id);
    if (activeTrailer) p.set('video', activeTrailer.id);
    if (activeBook) {
      p.set('book', activeBook.id);
      p.set('page', String(activeBookPage + 1));
    }
    const qs = p.toString();
    const nextHash = `#${tab}${qs ? `?${qs}` : ''}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [
    tab,
    eraFilter,
    tagFilter,
    sourceFilter,
    trailerCatFilter,
    clientCatFilter,
    search,
    viewMode,
    activeIndex,
    filteredImages,
    activeTrailer,
    activeBook,
    activeBookPage,
  ]);

  const visibleImages = useMemo(() => filteredImages.slice(0, limit), [filteredImages, limit]);
  const visibleTrailers = useMemo(() => filteredTrailers.slice(0, limit), [filteredTrailers, limit]);

  const resetFilters = () => {
    setEraFilter('all');
    setTagFilter('all');
    setSourceFilter('all');
    setTrailerCatFilter('all');
    setClientCatFilter('all');
    setSearch('');
    setLimit(PAGE_SIZE);
  };

  const hasFilters =
    eraFilter !== 'all' ||
    tagFilter !== 'all' ||
    sourceFilter !== 'all' ||
    trailerCatFilter !== 'all' ||
    clientCatFilter !== 'all' ||
    search.trim() !== '';

  const isIconsGrid = tab === 'client' && clientCatFilter === 'icons';
  const activeCatalogLoaded =
    tab === 'trailers'
      ? Boolean(trailerCatalog)
      : tab === 'client'
        ? Boolean(clientCatalog)
        : tab === 'books'
          ? Boolean(bookCatalog)
          : Boolean(mediaCatalog);

  const onThumbError = (fullRel: string) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fb) return;
    img.dataset.fb = '1';
    img.src = `${baseUrl}${fullRel}`;
  };

  return (
    <div className="media-app" id="top">
      <audio ref={audioRef} loop autoPlay preload="auto" src={`${baseUrl}audio/${SEASON_AUDIO[seasonTheme]}`} />
      <Navbar locale={locale} baseUrl={baseUrl} seasonTheme={seasonTheme} onChangeLocale={handleChangeLocale} />

      <section
        className="media-hero"
        style={{ backgroundImage: `url(${baseUrl}img/common.jpg)` }}
      >
        <div className="media-hero-scrim" aria-hidden="true" />
        <div className="media-hero-watermark" aria-hidden="true">
          LESTANIA
        </div>
        <div className="media-hero-inner">
          <img
            className="media-hero-logo"
            src={`${baseUrl}img/${SEASON_LOGOS[seasonTheme]}`}
            alt="Dragon's Dogma Online"
          />
          <div className="media-hero-eyebrow">
            <span>DRAGON&apos;S DOGMA ONLINE · ARCHIVAL MEDIA VAULT</span>
          </div>
          <h1>{t.heroTitle}</h1>
          <div className="hero-hairline" aria-hidden="true" />
          <p className="media-hero-sub">{t.heroSubtitle}</p>
        </div>
      </section>

      <main className="media-frame">

        {/* Two-level navigation: Row 1 = Media Type tabs */}
        <div className="media-tabs" role="tablist">
          {VALID_TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`media-tab${tab === key ? ' is-active' : ''}`}
              onClick={() => selectTab(key)}
            >
              <span>{t.tabs[key]}</span>
              <span className="tab-count">
                {(key === 'client' && !clientCatalog) || (key === 'books' && !bookCatalog)
                  ? '…'
                  : tabCounts[key].toLocaleString()}
              </span>
            </button>
          ))}
        </div>

        {/* Row 2 = Season / Era Matrix Switcher (shown on all web + trailer tabs) */}
        {tab !== 'client' && (
          <div className="era-bar" role="group" aria-label="Era filter">
            {(['all', 'prelaunch', 'season1', 'season2', 'season3', 'undated'] as const).map((ek) =>
              tab === 'trailers' && ek === 'undated' ? null : (
                <button
                  key={ek}
                  type="button"
                  className={`era-pill${eraFilter === ek ? ' is-active' : ''}`}
                  onClick={() => {
                    setEraFilter(ek);
                    setLimit(PAGE_SIZE);
                  }}
                >
                  {t.eraPills[ek]}
                </button>
              ),
            )}
          </div>
        )}

        {/* Filter bar */}
        <section className="media-controls">
          <div className="controls-row">
            <input
              type="search"
              className="media-search-input"
              placeholder={t.searchPlaceholder}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(PAGE_SIZE);
              }}
            />

            {tab === 'client' ? (
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                aria-label={t.sortLabel}
              >
                <option value="catalog">{t.sortDefault}</option>
                <option value="resolution">{t.sortRes}</option>
              </select>
            ) : (
              tab !== 'trailers' &&
              tab !== 'books' && (
                <>
                  <select
                    value={sourceFilter}
                    onChange={(e) => {
                      setSourceFilter(e.target.value);
                      setLimit(PAGE_SIZE);
                    }}
                    aria-label="Source filter"
                  >
                    <option value="all">{t.sourceAll}</option>
                    {availableSources.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortMode)}
                    aria-label={t.sortLabel}
                  >
                    <option value="newest">{t.sortNewest}</option>
                    <option value="oldest">{t.sortOldest}</option>
                    <option value="resolution">{t.sortRes}</option>
                  </select>
                </>
              )
            )}

            {tab !== 'trailers' && tab !== 'books' && !isIconsGrid && (
              <div className="view-toggle" role="group" aria-label="Layout view mode">
                <button
                  type="button"
                  className={`view-btn${viewMode === 'justified' ? ' is-active' : ''}`}
                  onClick={() => setViewMode('justified')}
                >
                  {t.viewJustified}
                </button>
                <button
                  type="button"
                  className={`view-btn${viewMode === 'grid' ? ' is-active' : ''}`}
                  onClick={() => setViewMode('grid')}
                >
                  {t.viewCards}
                </button>
              </div>
            )}

            {hasFilters && (
              <button type="button" className="reset-btn" onClick={resetFilters}>
                {t.clearFilters}
              </button>
            )}
          </div>

          {/* Content Tag Chips / Trailer or Client Subcategories */}
          {tab === 'trailers' ? (
            <div className="tag-chips">
              {(['all', 'season_pv', 'vocations', 'collaborations', 'dev_reports'] as const).map((ck) => (
                <button
                  key={ck}
                  type="button"
                  className={`chip${trailerCatFilter === ck ? ' is-active' : ''}`}
                  onClick={() => {
                    setTrailerCatFilter(ck);
                    setLimit(PAGE_SIZE);
                  }}
                >
                  {t.trailerCats[ck]}
                </button>
              ))}
            </div>
          ) : tab === 'client' ? (
            <div className="tag-chips">
              {(
                [
                  'all',
                  'loading',
                  'maps',
                  'news',
                  'tutorials',
                  'spots',
                  'quests',
                  'cards_frames',
                  'vocations_ui',
                  'icons',
                ] as const
              ).map((ck) => (
                <button
                  key={ck}
                  type="button"
                  className={`chip${clientCatFilter === ck ? ' is-active' : ''}`}
                  onClick={() => {
                    setClientCatFilter(ck);
                    setLimit(ck === 'icons' ? 144 : PAGE_SIZE);
                  }}
                >
                  <span>{t.clientCats[ck]}</span>
                  {clientCatalog && (
                    <span className="chip-count">{(clientSubCounts[ck] || 0).toLocaleString()}</span>
                  )}
                </button>
              ))}
            </div>
          ) : tab === 'books' ? null : (
            <div className="tag-chips">
              <button
                type="button"
                className={`chip${tagFilter === 'all' ? ' is-active' : ''}`}
                onClick={() => {
                  setTagFilter('all');
                  setLimit(PAGE_SIZE);
                }}
              >
                {locale === 'ja' ? 'すべて' : 'All Topics'}
              </button>
              {(Object.keys(t.tags) as Array<keyof typeof t.tags>).map((tk) => (
                <button
                  key={tk}
                  type="button"
                  className={`chip${tagFilter === tk ? ' is-active' : ''}`}
                  onClick={() => {
                    setTagFilter(tagFilter === tk ? 'all' : tk);
                    setLimit(PAGE_SIZE);
                  }}
                >
                  {t.tags[tk]}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Status count */}
        <div className="media-count-bar">
          {!activeCatalogLoaded ? (
            <span>{t.loading}</span>
          ) : tab === 'trailers' ? (
            <span>{t.showing(visibleTrailers.length, filteredTrailers.length)}</span>
          ) : tab === 'books' ? (
            <span>{t.showing(filteredBooks.length, filteredBooks.length)}</span>
          ) : (
            <span>{t.showing(visibleImages.length, filteredImages.length)}</span>
          )}
        </div>

        {/* Grid / Justified View / Bookshelf */}
        {tab === 'books' ? (
          filteredBooks.length === 0 && bookCatalog ? (
            <p className="media-empty">{t.noResults}</p>
          ) : (
            <div className="books-grid">
              {filteredBooks.map((bk) => {
                const bTitle = locale === 'ja' ? bk.titleJa : bk.titleEn;
                const bSub = locale === 'ja' ? bk.subtitleJa : bk.subtitleEn;
                return (
                  <div key={bk.id} className="book-card">
                    <button
                      type="button"
                      className="book-cover-wrap"
                      onClick={() => {
                        setActiveBook(bk);
                        setActiveBookPage(0);
                      }}
                    >
                      <img src={`${baseUrl}${bk.cover}`} alt={bTitle} loading="lazy" />
                    </button>
                    <div className="book-meta">
                      <div className="card-badges">
                        <span className="badge-era">{bk.date}</span>
                        <span className="badge-src">{t.books.pagesCount(bk.pageCount)}</span>
                      </div>
                      <h3 className="book-title">{bTitle}</h3>
                      <p className="book-sub">{bSub}</p>
                      <button
                        type="button"
                        className="book-open-btn"
                        onClick={() => {
                          setActiveBook(bk);
                          setActiveBookPage(0);
                        }}
                      >
                        {t.books.open}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : tab === 'trailers' ? (
          filteredTrailers.length === 0 && trailerCatalog ? (
            <p className="media-empty">{t.noResults}</p>
          ) : (
            <div className="trailer-grid">
              {visibleTrailers.map((tr) => {
                const title = locale === 'ja' ? tr.titleJa : tr.titleEn;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    className="trailer-card"
                    onClick={() => openTrailer(tr)}
                  >
                    <div className="trailer-thumb-wrap">
                      <img src={tr.thumb} alt={title} loading="lazy" />
                      <span className="play-badge" aria-hidden="true">
                        <span className="play-tri" />
                      </span>
                      {tr.duration && <span className="dur-badge">{tr.duration}</span>}
                    </div>
                    <div className="trailer-meta">
                      <div className="card-badges">
                        <span className="badge-era">{t.eras[tr.era].split(' ')[0]}</span>
                        <span className="badge-src">{t.trailerCats[tr.category]}</span>
                      </div>
                      <h3 className="card-title">{title}</h3>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : filteredImages.length === 0 && activeCatalogLoaded ? (
          <p className="media-empty">{t.noResults}</p>
        ) : viewMode === 'justified' && !isIconsGrid ? (
          <div className="media-justified">
            {visibleImages.map((item, idx) => {
              const title = locale === 'ja' ? item.titleJa : item.titleEn;
              const ar = Math.min(3.2, Math.max(0.45, (item.origWidth || 16) / (item.origHeight || 9)));
              const isSmall = item.origWidth <= 128 && item.origHeight <= 128;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`j-tile${item.section === 'client' || isSmall ? ' is-contain' : ''}`}
                  style={{
                    flexGrow: ar,
                    flexBasis: `${Math.round(ar * 240)}px`,
                    minWidth: isSmall ? '110px' : '140px',
                    maxWidth: '580px',
                  }}
                  onClick={() => setActiveIndex(idx)}
                >
                  <img src={`${baseUrl}${item.thumb}`} alt={title} loading="lazy" onError={onThumbError(item.full)} />
                  <div className="j-overlay">
                    <div className="j-overlay-title">{title}</div>
                    <div className="j-overlay-sub">
                      {item.section === 'client' && item.subcategory
                        ? t.clientCats[item.subcategory as keyof typeof t.clientCats] || item.subcategory
                        : item.date || item.source}{' '}
                      · {item.origWidth}×{item.origHeight}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className={`media-grid${isIconsGrid ? ' is-icons-grid' : ''}`}>
            {visibleImages.map((item, idx) => {
              const title = locale === 'ja' ? item.titleJa : item.titleEn;
              const isSmallIcon = item.section === 'client' && item.origWidth <= 128 && item.origHeight <= 128;
              const thumbClass = isSmallIcon
                ? 'media-thumb-wrap is-icon-box'
                : item.section === 'client'
                  ? 'media-thumb-wrap is-contain'
                  : 'media-thumb-wrap';
              return (
                <button
                  key={item.id}
                  type="button"
                  className="media-card"
                  onClick={() => setActiveIndex(idx)}
                >
                  <div className={thumbClass}>
                    <img src={`${baseUrl}${item.thumb}`} alt={title} loading="lazy" onError={onThumbError(item.full)} />
                    <span className="res-badge">
                      {item.origWidth}×{item.origHeight}
                    </span>
                  </div>
                  <div className="media-card-meta">
                    {!isIconsGrid && (
                      <div className="card-badges">
                        <span className="badge-era">
                          {item.section === 'client' && item.subcategory
                            ? t.clientCats[item.subcategory as keyof typeof t.clientCats] || item.subcategory
                            : item.date || t.eras[item.era].split(' ')[0]}
                        </span>
                        <span className="badge-src">{item.source}</span>
                      </div>
                    )}
                    <div className="card-title">{title}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Load more */}
        {tab === 'books'
          ? null
          : tab === 'trailers'
            ? visibleTrailers.length < filteredTrailers.length && (
                <div className="load-more-wrap">
                  <button type="button" className="load-more-btn" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                    {t.loadMore(filteredTrailers.length - visibleTrailers.length)}
                  </button>
                </div>
              )
            : visibleImages.length < filteredImages.length && (
                <div className="load-more-wrap">
                  <button type="button" className="load-more-btn" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                    {t.loadMore(filteredImages.length - visibleImages.length)}
                  </button>
                </div>
              )}

        <footer className="media-footer">
          <p>{t.footerNote}</p>
        </footer>
      </main>

      <aside className="bgm-dock" aria-label={t.bgm.titleTheme}>
        {bgmCollapsed ? (
          <button
            type="button"
            className="bgm-dock-toggle"
            onClick={() => setBgmCollapsed(false)}
            aria-label={t.bgm.expand}
            title={t.bgm.expand}
          >
            <span>{bgmPlaying ? '♫' : '♪'}</span>
            <span>S{SEASON_ORDER.indexOf(seasonTheme) + 1}</span>
          </button>
        ) : (
          <div className="season-audio-bar">
            <button
              type="button"
              className={`bgm-play-btn${bgmPlaying ? ' is-playing' : ''}`}
              onClick={toggleBgm}
              aria-label={bgmPlaying ? t.bgm.pause : t.bgm.play}
              title={bgmPlaying ? t.bgm.pause : t.bgm.play}
            >
              {bgmPlaying ? '⏸' : '▶'}
            </button>
            <button
              type="button"
              className="season-nav-btn"
              onClick={() => cycleSeason(-1)}
              aria-label={t.bgm.prev}
              title={t.bgm.prev}
            >
              ‹
            </button>
            {SEASON_ORDER.map((sk, idx) => (
              <button
                key={sk}
                type="button"
                className={`season-pill-btn${seasonTheme === sk ? ' is-active' : ''}`}
                onClick={() => selectSeasonTheme(sk)}
              >
                S{idx + 1}
              </button>
            ))}
            <button
              type="button"
              className="season-nav-btn"
              onClick={() => cycleSeason(1)}
              aria-label={t.bgm.next}
              title={t.bgm.next}
            >
              ›
            </button>
            <span className="season-theme-label">{t.seasonThemes[seasonTheme]}</span>
            <button
              type="button"
              className="bgm-mute-btn"
              onClick={() => setBgmMuted((m) => !m)}
              aria-label={bgmMuted ? t.bgm.unmute : t.bgm.mute}
              title={bgmMuted ? t.bgm.unmute : t.bgm.mute}
            >
              {bgmMuted ? '🔇' : '🔊'}
            </button>
            <input
              type="range"
              className="bgm-volume"
              min={0}
              max={1}
              step={0.05}
              value={bgmMuted ? 0 : bgmVolume}
              onChange={(e) => {
                setBgmMuted(false);
                setBgmVolume(parseFloat(e.target.value));
              }}
              aria-label="Volume"
            />
            <button
              type="button"
              className="bgm-collapse-btn"
              onClick={() => setBgmCollapsed(true)}
              aria-label={t.bgm.minimize}
              title={t.bgm.minimize}
            >
              —
            </button>
          </div>
        )}
      </aside>

      {showTopBtn && (
        <button
          type="button"
          className="mandragora-top"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          style={{ backgroundImage: `url(${baseUrl}img/_parts_ui_pageTop_m@2x.png)` }}
        />
      )}

      <Lightbox
        item={activeIndex !== null ? filteredImages[activeIndex] ?? null : null}
        index={activeIndex}
        items={filteredImages}
        baseUrl={baseUrl}
        locale={locale}
        onClose={() => setActiveIndex(null)}
        onPrev={() => setActiveIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
        onNext={() => setActiveIndex((i) => (i !== null && i < filteredImages.length - 1 ? i + 1 : i))}
        onSelectIndex={(idx) => setActiveIndex(idx)}
        onTagClick={(tg) => {
          setTagFilter(tg);
          if (tab === 'client') setTab('all');
          setLimit(PAGE_SIZE);
        }}
        onSubcategoryClick={(sub) => {
          setTab('client');
          setClientCatFilter(sub);
          setLimit(sub === 'icons' ? 144 : PAGE_SIZE);
        }}
        hasPrev={activeIndex !== null && activeIndex > 0}
        hasNext={activeIndex !== null && activeIndex < filteredImages.length - 1}
      />

      <TrailerModal trailer={activeTrailer} locale={locale} onClose={closeTrailer} />

      <BookReader
        book={activeBook}
        pageIndex={activeBookPage}
        baseUrl={baseUrl}
        locale={locale}
        onChangePage={setActiveBookPage}
        onClose={() => setActiveBook(null)}
      />
    </div>
  );
};
