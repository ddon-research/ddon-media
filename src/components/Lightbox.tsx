import React, { useEffect, useState, useRef } from 'react';
import { Locale, STRINGS } from '../i18n';

export interface MediaItem {
  id: string;
  section: 'artwork' | 'screenshots' | 'events' | 'client';
  subcategory?: string;
  tags: string[];
  era: 'prelaunch' | 'season1' | 'season2' | 'season3' | 'undated';
  date: string;
  titleJa: string;
  titleEn: string;
  source: string;
  origPath: string;
  relatedUrl: string;
  width: number;
  height: number;
  origWidth: number;
  origHeight: number;
  origFormat: string;
  origBytes: number;
  webpBytes: number;
  thumb: string;
  full: string;
}

interface LightboxProps {
  item: MediaItem | null;
  index: number | null;
  items: MediaItem[];
  baseUrl: string;
  locale: Locale;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSelectIndex: (idx: number) => void;
  onTagClick: (tag: string) => void;
  onSubcategoryClick?: (sub: string) => void;
  hasPrev: boolean;
  hasNext: boolean;
}

export const Lightbox: React.FC<LightboxProps> = ({
  item,
  index,
  items,
  baseUrl,
  locale,
  onClose,
  onPrev,
  onNext,
  onSelectIndex,
  onTagClick,
  onSubcategoryClick,
  hasPrev,
  hasNext,
}) => {
  const t = STRINGS[locale];
  const [zoom, setZoom] = useState<'fit' | number>('fit');
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const stripActiveRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; px: number; py: number }>({
    active: false,
    sx: 0,
    sy: 0,
    px: 0,
    py: 0,
  });

  useEffect(() => {
    setZoom('fit');
    setPan({ x: 0, y: 0 });
  }, [item?.id]);

  useEffect(() => {
    stripActiveRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [index]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    const onFilmImgError = (fb: string) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fb) return;
    img.dataset.fb = '1';
    img.src = fb;
  };

  return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      shellRef.current?.requestFullscreen().catch(() => {});
    }
  };

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      else if (e.key === 'ArrowRight' && hasNext) onNext();
      else if (e.key === '+' || e.key === '=') setZoom((z) => (z === 'fit' ? 1.5 : Math.min(4, z + 0.5)));
      else if (e.key === '-') setZoom((z) => (z === 'fit' ? 'fit' : z <= 0.75 ? 'fit' : z - 0.5));
      else if (e.key === '0') {
        setZoom('fit');
        setPan({ x: 0, y: 0 });
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    const onFilmImgError = (fb: string) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fb) return;
    img.dataset.fb = '1';
    img.src = fb;
  };

  return () => window.removeEventListener('keydown', onKey);
  }, [item, hasPrev, hasNext, onClose, onPrev, onNext]);

  if (!item || index === null) return null;

  const title = locale === 'ja' ? item.titleJa : item.titleEn;
  const fullSrc = `${baseUrl}${item.full}`;
  const isZoomed = zoom !== 'fit';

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
      return Math.min(4, next);
    });
  };

  // Fetch as Blob -> ObjectURL so <a download> honors filename across all browsers & CDNs
  const handleDownload = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const filename = `${item.id}.webp`;
    try {
      const res = await fetch(fullSrc);
      if (!res.ok) throw new Error('fetch failed');
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    } catch {
      const a = document.createElement('a');
      a.href = fullSrc;
      a.download = filename;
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

  const stripStart = Math.max(0, index - 12);
  const stripEnd = Math.min(items.length, index + 13);
  const stripSlice = items.slice(stripStart, stripEnd);

  const onFilmImgError = (fb: string) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fb) return;
    img.dataset.fb = '1';
    img.src = fb;
  };

  return (
    <div className="lb-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="lb-shell" ref={shellRef} onClick={(e) => e.stopPropagation()}>
        <div className="lb-stage" onWheel={handleWheel}>
          <div className="lb-topbar">
            <div className="lb-zoom-group">
              <span className="lb-counter">
                {(index + 1).toLocaleString()} / {items.length.toLocaleString()}
              </span>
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
              <button
                type="button"
                className={zoom === 2 ? 'active' : ''}
                onClick={() => setZoom(2)}
              >
                {t.lightbox.zoom200}
              </button>
              <button type="button" onClick={toggleFullscreen}>
                {isFullscreen ? t.lightbox.exitFullscreen : `⛶ ${t.lightbox.fullscreen}`}
              </button>
              <button type="button" onClick={handleCopyLink}>
                {copied ? `✓ ${t.lightbox.copied}` : `🔗 ${t.lightbox.copyLink}`}
              </button>
              <a className="lb-dl-btn" href={fullSrc} download={`${item.id}.webp`} onClick={handleDownload}>
                ⬇ {t.lightbox.download}
              </a>
            </div>
            <button type="button" className="lb-close" onClick={onClose} aria-label="Close">
              ✕
            </button>
          </div>

          <div
            className={`lb-img-wrap${isZoomed ? ' is-zoomed' : ''}`}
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
            <img
              src={fullSrc}
              alt={title}
              draggable={false}
              style={
                isZoomed
                  ? {
                      maxWidth: 'none',
                      maxHeight: 'none',
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    }
                  : undefined
              }
            />
          </div>

          {hasPrev && (
            <button type="button" className="lb-arrow lb-prev" onClick={onPrev} aria-label="Previous">
              ‹
            </button>
          )}
          {hasNext && (
            <button type="button" className="lb-arrow lb-next" onClick={onNext} aria-label="Next">
              ›
            </button>
          )}

          {stripSlice.length > 1 && (
            <div className="lb-filmstrip" aria-label="Thumbnail strip">
              {stripSlice.map((sItem, i) => {
                const absIdx = stripStart + i;
                const active = absIdx === index;
                const onFilmImgError = (fb: string) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fb) return;
    img.dataset.fb = '1';
    img.src = fb;
  };

  return (
                  <button
                    key={sItem.id}
                    ref={active ? stripActiveRef : undefined}
                    type="button"
                    className={`lb-film-item${active ? ' is-active' : ''}`}
                    onClick={() => onSelectIndex(absIdx)}
                    aria-label={locale === 'ja' ? sItem.titleJa : sItem.titleEn}
                  >
                    <img src={`${baseUrl}${sItem.thumb}`} alt="" loading="lazy" onError={onFilmImgError(`${baseUrl}${sItem.full}`)} />
                  </button>
                );
              })}
            </div>
          )}

          <div className="lb-hint">{t.lightbox.closeHint}</div>
        </div>

        <aside className="lb-meta">
          <h3>{title}</h3>
          <dl>
            <dt>{t.lightbox.dimensions}</dt>
            <dd>
              {item.origWidth} × {item.origHeight} px
            </dd>
            <dt>{t.lightbox.era}</dt>
            <dd>
              {t.eras[item.era]}
              {item.date ? ` (${item.date})` : ''}
            </dd>
            <dt>{t.lightbox.source}</dt>
            <dd>{item.source}</dd>
            {item.section === 'client' && item.subcategory && (
              <>
                <dt>{t.lightbox.subcategory}</dt>
                <dd className="lb-tag-list">
                  <button
                    type="button"
                    className="badge-tag lb-tag-btn"
                    onClick={() => {
                      onSubcategoryClick?.(item.subcategory!);
                      onClose();
                    }}
                  >
                    {t.clientCats[item.subcategory as keyof typeof t.clientCats] || item.subcategory}
                  </button>
                </dd>
              </>
            )}
            <dt>{t.lightbox.tags}</dt>
            <dd className="lb-tag-list">
              {item.tags.map((tg) => (
                <button
                  key={tg}
                  type="button"
                  className="badge-tag lb-tag-btn"
                  onClick={() => {
                    onTagClick(tg);
                    onClose();
                  }}
                >
                  {t.tags[tg as keyof typeof t.tags] || tg}
                </button>
              ))}
            </dd>
            <dt>{t.lightbox.path}</dt>
            <dd className="lb-path">{item.origPath}</dd>
          </dl>
          {item.relatedUrl && (
            <a className="lb-related-btn" href={item.relatedUrl} target="_blank" rel="noopener noreferrer">
              {t.lightbox.openSource} →
            </a>
          )}
        </aside>
      </div>
    </div>
  );
};
