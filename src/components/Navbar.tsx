import React, { useState, useRef, useEffect } from 'react';
import { Locale, SeasonTheme, STRINGS } from '../i18n';

const SEASON_LOGO_FILE: Record<SeasonTheme, string> = {
  season1: 'logo_s1.png',
  season2: 'logo_s2.png',
  season3: 'logo_s3.png',
};

interface NavbarProps {
  locale: Locale;
  baseUrl: string;
  seasonTheme: SeasonTheme;
  onChangeLocale: (next: Locale) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ locale, baseUrl, seasonTheme, onChangeLocale }) => {
  const s = STRINGS[locale].nav;
  const suffix = locale === 'en' ? 'en/' : '';
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const links = [
    { label: s.members, href: `https://ddon-research.github.io/ddon-members/${suffix}`, current: false },
    { label: s.news, href: `https://ddon-research.github.io/ddon-news/${suffix}`, current: false },
    { label: s.manual, href: `https://ddon-research.github.io/ddon-manual/${suffix}`, current: false },
    { label: s.shop, href: `https://ddon-research.github.io/ddon-shop/${suffix}`, current: false },
    { label: s.starting, href: `https://ddon-research.github.io/ddon-starting/${suffix}`, current: false },
    { label: s.netcafe, href: `https://ddon-research.github.io/ddon-netcafe/${suffix}`, current: false },
    { label: s.media, href: '#top', current: true },
  ];

  return (
    <header className="pm-header-wrap">
      <nav className="ddon-navbar" aria-label="Main navigation">
        <div className="ddon-navbar-inner">
          <a className="ddon-brand-mark" href="#top" aria-label="Dragon's Dogma Online">
            <img className="brand-logo" src={`${baseUrl}img/${SEASON_LOGO_FILE[seasonTheme]}`} alt="" />
            <span className="brand-wordmark brand-full">
              {locale === 'ja' ? 'ドラゴンズドグマ オンライン' : "Dragon's Dogma Online"}
            </span>
            <span className="brand-wordmark brand-short">DDON</span>
          </a>
          <div className="ddon-nav-left">
            {links.map((l) => (
              <a
                key={l.label}
                className={`gnavi-tab${l.current ? ' gnavi-current' : ''}`}
                href={l.href}
              >
                {l.label}
              </a>
            ))}
          </div>
          <div className="ddon-nav-right" ref={langRef}>
            <button
              type="button"
              className="gnavi-tab gnavi-simple gnavi-lang-btn"
              onClick={() => setLangOpen((o) => !o)}
              aria-expanded={langOpen}
            >
              <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true" className="lang-svg">
                <path
                  fill="currentColor"
                  d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"
                />
              </svg>
              <span>{s.language}</span>
              <span className="caret-tri">▾</span>
            </button>
            {langOpen && (
              <ul className="ddon-lang-menu">
                <li>
                  <button
                    type="button"
                    className={locale === 'en' ? 'active' : ''}
                    onClick={() => {
                      onChangeLocale('en');
                      setLangOpen(false);
                    }}
                  >
                    English
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={locale === 'ja' ? 'active' : ''}
                    onClick={() => {
                      onChangeLocale('ja');
                      setLangOpen(false);
                    }}
                  >
                    日本語
                  </button>
                </li>
              </ul>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
};
