import React, { useEffect, useMemo, useState } from 'react';
import { detectInitialLocale, Locale, STRINGS } from './i18n';
import { Navbar } from './components/Navbar';
import { Lightbox, MediaItem } from './components/Lightbox';
import { TrailerItem, TrailerModal } from './components/TrailerModal';

type SectionTab = 'artwork' | 'screenshots' | 'events' | 'trailers' | 'all';
type SortMode = 'newest' | 'oldest' | 'resolution';

interface MediaCatalog {
  stats: {
    count: number;
    origBytes: number;
    webpFullBytes: number;
    webpThumbBytes: number;
  };
  items: MediaItem[];
}

interface TrailerCatalog {
  count: number;
  items: TrailerItem[];
}

const PAGE_SIZE = 72;

function getBaseUrl(): string {
  const p = window.location.pathname;
  return p === '/ddon-media' || p.startsWith('/ddon-media/') ? '/ddon-media/' : './';
}

function parseHashSection(): SectionTab {
  const h = window.location.hash.replace(/^#/, '').toLowerCase();
  if (h === 'artwork' || h === 'screenshots' || h === 'events' || h === 'trailers' || h === 'all') {
    return h;
  }
  return 'artwork';
}

export const App: React.FC = () => {
  const baseUrl = useMemo(() => getBaseUrl(), []);
  const [locale, setLocale] = useState<Locale>(() => detectInitialLocale());
  const [tab, setTab] = useState<SectionTab>(() => parseHashSection());
  const [eraFilter, setEraFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [trailerCatFilter, setTrailerCatFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [sort, setSort] = useState<SortMode>('newest');
  const [limit, setLimit] = useState<number>(PAGE_SIZE);

  const [mediaCatalog, setMediaCatalog] = useState<MediaCatalog | null>(null);
  const [trailerCatalog, setTrailerCatalog] = useState<TrailerCatalog | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [activeTrailer, setActiveTrailer] = useState<TrailerItem | null>(null);
  const [showTopBtn, setShowTopBtn] = useState(false);

  const t = STRINGS[locale];

  useEffect(() => {
    document.title = t.siteTitle;
    document.documentElement.lang = locale;
  }, [locale, t.siteTitle]);

  useEffect(() => {
    document.documentElement.style.backgroundImage = `url(${baseUrl}img/common.jpg)`;
  }, [baseUrl]);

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
    const onHash = () => setTab(parseHashSection());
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
    setLimit(PAGE_SIZE);
    setActiveIndex(null);
    window.history.replaceState(null, '', `#${next}`);
  };

  const availableSources = useMemo(() => {
    if (!mediaCatalog) return [];
    const set = new Set<string>();
    for (const it of mediaCatalog.items) set.add(it.source);
    return [...set].sort();
  }, [mediaCatalog]);

  const tabCounts = useMemo(() => {
    const c = { artwork: 0, screenshots: 0, events: 0, all: 0, trailers: trailerCatalog?.count || 0 };
    if (!mediaCatalog) return c;
    c.all = mediaCatalog.items.length;
    for (const it of mediaCatalog.items) {
      c[it.section] = (c[it.section] || 0) + 1;
    }
    return c;
  }, [mediaCatalog, trailerCatalog]);

  const filteredImages = useMemo(() => {
    if (!mediaCatalog || tab === 'trailers') return [];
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
    if (sort === 'newest') {
      sorted.sort((a, b) => (b.date || '0000').localeCompare(a.date || '0000') || b.origWidth * b.origHeight - a.origWidth * a.origHeight);
    } else if (sort === 'oldest') {
      sorted.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || b.origWidth * b.origHeight - a.origWidth * a.origHeight);
    } else {
      sorted.sort((a, b) => b.origWidth * b.origHeight - a.origWidth * a.origHeight);
    }
    return sorted;
  }, [mediaCatalog, tab, eraFilter, tagFilter, sourceFilter, search, sort]);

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

  const visibleImages = useMemo(() => filteredImages.slice(0, limit), [filteredImages, limit]);
  const visibleTrailers = useMemo(() => filteredTrailers.slice(0, limit), [filteredTrailers, limit]);

  const resetFilters = () => {
    setEraFilter('all');
    setTagFilter('all');
    setSourceFilter('all');
    setTrailerCatFilter('all');
    setSearch('');
    setLimit(PAGE_SIZE);
  };

  const hasFilters =
    eraFilter !== 'all' || tagFilter !== 'all' || sourceFilter !== 'all' || trailerCatFilter !== 'all' || search.trim() !== '';

  const totalOrigMb = mediaCatalog ? (mediaCatalog.stats.origBytes / (1024 * 1024)).toFixed(0) : '0';
  const totalWebpMb = mediaCatalog
    ? ((mediaCatalog.stats.webpFullBytes + mediaCatalog.stats.webpThumbBytes) / (1024 * 1024)).toFixed(0)
    : '0';

  return (
    <div className="media-app" id="top">
      <Navbar locale={locale} baseUrl={baseUrl} onChangeLocale={handleChangeLocale} />

      <main className="media-frame">
        <section className="media-hero">
          <div className="media-hero-eyebrow">DRAGON&apos;S DOGMA ONLINE · ARCHIVAL MEDIA VAULT</div>
          <h1>{t.heroTitle}</h1>
          <p className="media-hero-sub">{t.heroSubtitle}</p>
          {mediaCatalog && (
            <div className="media-stats-pill">
              {t.statsBadge(mediaCatalog.stats.count + (trailerCatalog?.count || 0), totalOrigMb, totalWebpMb)}
            </div>
          )}
        </section>

        {/* FFXIV-inspired top media section tabs */}
        <div className="media-tabs" role="tablist">
          {(['artwork', 'screenshots', 'events', 'trailers', 'all'] as SectionTab[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`media-tab${tab === key ? ' is-active' : ''}`}
              onClick={() => selectTab(key)}
            >
              <span>{t.tabs[key]}</span>
              <span className="tab-count">{tabCounts[key].toLocaleString()}</span>
            </button>
          ))}
        </div>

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
            <select
              value={eraFilter}
              onChange={(e) => {
                setEraFilter(e.target.value);
                setLimit(PAGE_SIZE);
              }}
              aria-label="Era filter"
            >
              {(['all', 'prelaunch', 'season1', 'season2', 'season3', 'undated'] as const).map((ek) =>
                tab === 'trailers' && ek === 'undated' ? null : (
                  <option key={ek} value={ek}>
                    {t.eras[ek]}
                  </option>
                ),
              )}
            </select>

            {tab !== 'trailers' && (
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
            )}

            {hasFilters && (
              <button type="button" className="reset-btn" onClick={resetFilters}>
                {t.clearFilters}
              </button>
            )}
          </div>

          {/* Content Tag Chips or Trailer Subcategories */}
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
          ) : (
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
          {tab === 'trailers' ? (
            !trailerCatalog ? (
              <span>{t.loading}</span>
            ) : (
              <span>{t.showing(visibleTrailers.length, filteredTrailers.length)}</span>
            )
          ) : !mediaCatalog ? (
            <span>{t.loading}</span>
          ) : (
            <span>{t.showing(visibleImages.length, filteredImages.length)}</span>
          )}
        </div>

        {/* Grid */}
        {tab === 'trailers' ? (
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
                    onClick={() => setActiveTrailer(tr)}
                  >
                    <div className="trailer-thumb-wrap">
                      <img src={tr.thumb} alt={title} loading="lazy" />
                      <span className="play-badge">▶</span>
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
        ) : filteredImages.length === 0 && mediaCatalog ? (
          <p className="media-empty">{t.noResults}</p>
        ) : (
          <div className="media-grid">
            {visibleImages.map((item, idx) => {
              const title = locale === 'ja' ? item.titleJa : item.titleEn;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="media-card"
                  onClick={() => setActiveIndex(idx)}
                >
                  <div className="media-thumb-wrap">
                    <img src={`${baseUrl}${item.thumb}`} alt={title} loading="lazy" />
                    <span className="res-badge">
                      {item.origWidth}×{item.origHeight}
                    </span>
                  </div>
                  <div className="media-card-meta">
                    <div className="card-badges">
                      <span className="badge-era">{item.date || t.eras[item.era].split(' ')[0]}</span>
                      <span className="badge-src">{item.source}</span>
                    </div>
                    <div className="card-title">{title}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Load more */}
        {tab === 'trailers'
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
        baseUrl={baseUrl}
        locale={locale}
        onClose={() => setActiveIndex(null)}
        onPrev={() => setActiveIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
        onNext={() => setActiveIndex((i) => (i !== null && i < filteredImages.length - 1 ? i + 1 : i))}
        hasPrev={activeIndex !== null && activeIndex > 0}
        hasNext={activeIndex !== null && activeIndex < filteredImages.length - 1}
      />

      <TrailerModal trailer={activeTrailer} locale={locale} onClose={() => setActiveTrailer(null)} />
    </div>
  );
};
