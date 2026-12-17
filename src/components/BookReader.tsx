import React, { useEffect, useRef, useState } from 'react';
import { Locale, STRINGS } from '../i18n';

export interface BookPage {
  id: string;
  index: number;
  labelJa: string;
  labelEn: string;
  width: number;
  height: number;
  isSpread: boolean;
  page: string;
  thumb: string;
}

export interface BookEntry {
  id: string;
  titleJa: string;
  titleEn: string;
  subtitleJa: string;
  subtitleEn: string;
  era: 'prelaunch' | 'season1' | 'season2' | 'season3';
  date: string;
  layout: 'single' | 'spread';
  direction: 'rtl' | 'ltr';
  pageCount: number;
  webpBytes: number;
  cover: string;
  pages: BookPage[];
}

interface BookReaderProps {
  book: BookEntry | null;
  pageIndex: number;
  baseUrl: string;
  locale: Locale;
  onChangePage: (idx: number) => void;
  onClose: () => void;
}

export const BookReader: React.FC<BookReaderProps> = ({
  book,
  pageIndex,
  baseUrl,
  locale,
  onChangePage,
  onClose,
}) => {
  const t = STRINGS[locale];
  const [spreadMode, setSpreadMode] = useState(true);
  const [dirRtl, setDirRtl] = useState(true);
  const [zoom, setZoom] = useState<'fit' | number>('fit');
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showDrawer, setShowDrawer] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; px: number; py: number }>({
    active: false,
    sx: 0,
    sy: 0,
    px: 0,
    py: 0,
  });

  useEffect(() => {
    if (!book) return;
    setSpreadMode(book.layout === 'single');
    setDirRtl(book.direction === 'rtl');
    setZoom('fit');
    setPan({ x: 0, y: 0 });
    setShowDrawer(false);
  }, [book?.id]);

  useEffect(() => {
    setZoom('fit');
    setPan({ x: 0, y: 0 });
  }, [pageIndex]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      shellRef.current?.requestFullscreen().catch(() => {});
    }
  };

  const pages = book?.pages || [];
  const total = pages.length;
  const safeIdx = total > 0 ? Math.max(0, Math.min(total - 1, pageIndex)) : 0;

  // For single-page books in Two-Page Spread mode: page 0 (cover) stands alone; 1+2, 3+4, etc. pair up
  const canPairTwo = Boolean(book && book.layout === 'single' && spreadMode);
  let displayIndices: number[];
  if (!book || total === 0) {
    displayIndices = [];
  } else if (!canPairTwo || safeIdx === 0) {
    displayIndices = [safeIdx];
  } else {
    const leftBase = safeIdx % 2 === 1 ? safeIdx : safeIdx - 1;
    const pair = [leftBase];
    if (leftBase + 1 < total - 1 || (leftBase + 1 === total - 1 && total % 2 === 1)) {
      pair.push(leftBase + 1);
    }
    displayIndices = pair;
  }

  // Visual left -> right order (RTL places first page of pair on the right, second on the left)
  const orderedIndices = displayIndices.length === 2 && dirRtl ? [displayIndices[1], displayIndices[0]] : displayIndices;

  const stepForward = () => {
    if (!displayIndices.length) return;
    const lastDisplayed = displayIndices[displayIndices.length - 1];
    if (lastDisplayed < total - 1) onChangePage(lastDisplayed + 1);
  };
  const stepBackward = () => {
    if (!displayIndices.length) return;
    const firstDisplayed = displayIndices[0];
    if (firstDisplayed > 0) {
      if (canPairTwo && firstDisplayed > 1) {
        onChangePage(Math.max(1, firstDisplayed - 2));
      } else {
        onChangePage(firstDisplayed - 1);
      }
    }
  };

  const canGoBack = displayIndices.length > 0 && displayIndices[0] > 0;
  const canGoFwd = displayIndices.length > 0 && displayIndices[displayIndices.length - 1] < total - 1;

  // ArrowLeft advances in RTL (manga/Japanese book reading order), retreats in LTR
  const onLeftClick = dirRtl ? stepForward : stepBackward;
  const onRightClick = dirRtl ? stepBackward : stepForward;
  const hasLeft = dirRtl ? canGoFwd : canGoBack;
  const hasRight = dirRtl ? canGoBack : canGoFwd;

  useEffect(() => {
    if (!book) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else onClose();
      } else if (e.key === 'ArrowLeft') {
        if (hasLeft) onLeftClick();
      } else if (e.key === 'ArrowRight') {
        if (hasRight) onRightClick();
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => (z === 'fit' ? 1.5 : Math.min(3, z + 0.5)));
      } else if (e.key === '-') {
        setZoom((z) => (z === 'fit' ? 'fit' : z <= 0.75 ? 'fit' : z - 0.5));
      } else if (e.key === '0') {
        setZoom('fit');
        setPan({ x: 0, y: 0 });
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [Boolean(book), hasLeft, hasRight, dirRtl, safeIdx, spreadMode, total]);

  if (!book) return null;

  const activePage = pages[safeIdx];
  const isZoomed = zoom !== 'fit';
  const bookTitle = locale === 'ja' ? book.titleJa : book.titleEn;
  const pageTitle = orderedIndices
    .map((idx) => (locale === 'ja' ? pages[idx].labelJa : pages[idx].labelEn))
    .join(' · ');

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((prev) => {
      const cur = prev === 'fit' ? 1 : prev;
      const next = cur + delta;
      if (next <= 0.75) {
        setPan({ x: 0, y: 0 });
        return 'fit';
      }
      return Math.min(3, next);
    });
  };

  const handleDownload = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const url = `${baseUrl}${activePage.page}`;
    const fname = `${book.id}_${activePage.id}.webp`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('fetch failed');
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    } catch {
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      a.click();
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="lb-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="br-shell" ref={shellRef} onClick={(e) => e.stopPropagation()}>
        <div className="br-topbar">
          <div className="br-title-group">
            <h3>{bookTitle}</h3>
            <span className="br-page-badge">
              {pageTitle} ({safeIdx + 1} / {total})
            </span>
          </div>
          <div className="lb-zoom-group">
            {book.layout === 'single' && (
              <button
                type="button"
                className={spreadMode ? 'active' : ''}
                onClick={() => setSpreadMode((s) => !s)}
              >
                {spreadMode ? t.books.twoPage : t.books.singlePage}
              </button>
            )}
            <button type="button" onClick={() => setDirRtl((d) => !d)}>
              {dirRtl ? t.books.rtl : t.books.ltr}
            </button>
            <button type="button" className={showDrawer ? 'active' : ''} onClick={() => setShowDrawer((d) => !d)}>
              {t.books.thumbnails}
            </button>
            <button
              type="button"
              className={zoom === 'fit' ? 'active' : ''}
              onClick={() => {
                setZoom('fit');
                setPan({ x: 0, y: 0 });
              }}
            >
              {t.lightbox.fit}
            </button>
            <button
              type="button"
              className={zoom === 1 ? 'active' : ''}
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
            >
              {t.lightbox.zoom100}
            </button>
            <button type="button" className={zoom === 2 ? 'active' : ''} onClick={() => setZoom(2)}>
              {t.lightbox.zoom200}
            </button>
            <button type="button" onClick={toggleFullscreen}>
              {isFullscreen ? t.lightbox.exitFullscreen : `⛶ ${t.lightbox.fullscreen}`}
            </button>
            <button type="button" onClick={handleCopyLink}>
              {copied ? `✓ ${t.lightbox.copied}` : `🔗 ${t.lightbox.copyLink}`}
            </button>
            <a className="lb-dl-btn" href={`${baseUrl}${activePage.page}`} download={`${book.id}_${activePage.id}.webp`} onClick={handleDownload}>
              ⬇ {t.books.downloadPage}
            </a>
            <button type="button" className="lb-close" onClick={onClose} aria-label="Close">
              ✕
            </button>
          </div>
        </div>

        <div className="br-stage" onWheel={handleWheel}>
          <div
            className={`br-spread-wrap${isZoomed ? ' is-zoomed' : ''}`}
            onMouseDown={(e) => {
              if (!isZoomed) return;
              dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
            }}
            onMouseMove={(e) => {
              if (!dragRef.current.active) return;
              setPan({
                x: dragRef.current.px + (e.clientX - dragRef.current.sx),
                y: dragRef.current.py + (e.clientY - dragRef.current.sy),
              });
            }}
            onMouseUp={() => {
              dragRef.current.active = false;
            }}
            onMouseLeave={() => {
              dragRef.current.active = false;
            }}
            onDoubleClick={() => {
              if (isZoomed) {
                setZoom('fit');
                setPan({ x: 0, y: 0 });
              } else {
                setZoom(1.5);
              }
            }}
          >
            <div
              className={`br-book-spread${orderedIndices.length === 2 || activePage.isSpread ? ' has-spine' : ''}`}
              style={
                isZoomed
                  ? { transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }
                  : undefined
              }
            >
              {orderedIndices.map((idx, slot) => (
                <div
                  key={pages[idx].id}
                  className={`br-leaf${orderedIndices.length === 2 ? (slot === 0 ? ' is-left-leaf' : ' is-right-leaf') : ''}`}
                >
                  <img
                    src={`${baseUrl}${pages[idx].page}`}
                    alt={locale === 'ja' ? pages[idx].labelJa : pages[idx].labelEn}
                    draggable={false}
                  />
                </div>
              ))}
            </div>
          </div>

          {hasLeft && (
            <button type="button" className="lb-arrow lb-prev" onClick={onLeftClick} aria-label="Left page">
              ‹
            </button>
          )}
          {hasRight && (
            <button type="button" className="lb-arrow lb-next" onClick={onRightClick} aria-label="Right page">
              ›
            </button>
          )}
        </div>

        {showDrawer && (
          <div className="br-drawer">
            {pages.map((pg, idx) => {
              const active = displayIndices.includes(idx);
              return (
                <button
                  key={pg.id}
                  type="button"
                  className={`br-drawer-item${active ? ' is-active' : ''}`}
                  onClick={() => onChangePage(idx)}
                >
                  <img src={`${baseUrl}${pg.thumb}`} alt="" loading="lazy" />
                  <span>{locale === 'ja' ? pg.labelJa : pg.labelEn}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="br-bottombar">
          <input
            type="range"
            className="br-scrubber"
            min={0}
            max={total - 1}
            value={safeIdx}
            onChange={(e) => onChangePage(parseInt(e.target.value, 10))}
            aria-label="Page slider"
          />
          <div className="br-hint">{t.books.readerHint(dirRtl)}</div>
        </div>
      </div>
    </div>
  );
};
