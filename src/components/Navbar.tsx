import React, { useState, useRef, useEffect } from 'react';
import { Locale, STRINGS } from '../i18n';

interface NavbarProps {
  locale: Locale;
  baseUrl: string;
  onChangeLocale: (next: Locale) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ locale, baseUrl, onChangeLocale }) => {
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
          <a className="ddon-brand-mark" href="#top" aria-label="DDON Media Archive">
            <span className="brand-diamond" aria-hidden="true" />
            <span className="brand-wordmark">DDON</span>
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
              <span className="lang-icon">A/あ</span> {s.language} <span className="caret-tri">▾</span>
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
