import React, { useEffect } from 'react';
import { Locale, STRINGS } from '../i18n';

export interface TrailerItem {
  id: string;
  order: number;
  titleJa: string;
  titleEn: string;
  category: 'season_pv' | 'vocations' | 'collaborations' | 'dev_reports';
  era: 'prelaunch' | 'season1' | 'season2' | 'season3';
  duration: string;
  durationSec: number;
  thumb: string;
  youtubeUrl: string;
}

interface TrailerModalProps {
  trailer: TrailerItem | null;
  locale: Locale;
  onClose: () => void;
}

export const TrailerModal: React.FC<TrailerModalProps> = ({ trailer, locale, onClose }) => {
  const t = STRINGS[locale];
  useEffect(() => {
    if (!trailer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [trailer, onClose]);

  if (!trailer) return null;

  const title = locale === 'ja' ? trailer.titleJa : trailer.titleEn;

  return (
    <div className="lb-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="tm-box" onClick={(e) => e.stopPropagation()}>
        <div className="tm-header">
          <div>
            <h3>{title}</h3>
            {locale === 'en' && trailer.titleEn !== trailer.titleJa && (
              <p className="tm-sub">{trailer.titleJa}</p>
            )}
          </div>
          <button type="button" className="lb-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="tm-iframe-wrap">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${trailer.id}?autoplay=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
        <div className="tm-footer">
          <span>
            {t.eras[trailer.era]} · {t.trailerCats[trailer.category]}
            {trailer.duration ? ` · ${trailer.duration}` : ''}
          </span>
          <a href={trailer.youtubeUrl} target="_blank" rel="noopener noreferrer" className="lb-dl-btn">
            {t.watchOnYt} ↗
          </a>
        </div>
      </div>
    </div>
  );
};
