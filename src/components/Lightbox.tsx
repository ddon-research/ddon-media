import React, { useEffect, useState, useRef } from 'react';
import { Locale, STRINGS } from '../i18n';

export interface MediaItem {
  id: string;
  section: 'artwork' | 'screenshots' | 'events';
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
  baseUrl: string;
  locale: Locale;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
}

const fmtKB = (b: number) => (b >= 1024 * 1024 ? `${(b / (1024 * 1024)).toFixed(2)} MB` : `${Math.round(b / 1024)} KB`);

export const Lightbox: React.FC<LightboxProps> = ({
  item,
  baseUrl,
  locale,
  onClose,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
}) => {
  const t = STRINGS[locale];
  const [zoom, setZoom] = useState<'fit' | number>('fit');
  const [pan, setPan] = useState({ x: 0, y: 0 });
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
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      else if (e.key === 'ArrowRight' && hasNext) onNext();
      else if (e.key === '+' || e.key === '=') setZoom((z) => (z === 'fit' ? 1.5 : Math.min(4, z + 0.5)));
      else if (e.key === '-') setZoom((z) => (z === 'fit' ? 'fit' : z <= 0.75 ? 'fit' : z - 0.5));
      else if (e.key === '0') {
        setZoom('fit');
        setPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, hasPrev, hasNext, onClose, onPrev, onNext]);

  if (!item) return null;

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

  return (
    <div className="lb-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="lb-shell" onClick={(e) => e.stopPropagation()}>
        <div className="lb-stage" onWheel={handleWheel}>
          <div className="lb-topbar">
            <div className="lb-zoom-group">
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
              <a className="lb-dl-btn" href={fullSrc} download={`${item.id}.webp`}>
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
          <div className="lb-hint">{t.lightbox.closeHint}</div>
        </div>

        <aside className="lb-meta">
          <h3>{title}</h3>
          <dl>
            <dt>{t.lightbox.dimensions}</dt>
            <dd>
              {item.origWidth} × {item.origHeight} px
              {(item.width !== item.origWidth || item.height !== item.origHeight) && ` (WebP: ${item.width}×${item.height})`}
            </dd>
            <dt>{t.lightbox.originalFile}</dt>
            <dd>
              {fmtKB(item.origBytes)} · {item.origFormat}
            </dd>
            <dt>{t.lightbox.compressedSize}</dt>
            <dd>{fmtKB(item.webpBytes)} WebP</dd>
            <dt>{t.lightbox.era}</dt>
            <dd>
              {t.eras[item.era]}
              {item.date ? ` (${item.date})` : ''}
            </dd>
            <dt>{t.lightbox.source}</dt>
            <dd>{item.source}</dd>
            <dt>{t.lightbox.tags}</dt>
            <dd className="lb-tag-list">
              {item.tags.map((tg) => (
                <span key={tg} className="badge-tag">
                  {t.tags[tg as keyof typeof t.tags] || tg}
                </span>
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
