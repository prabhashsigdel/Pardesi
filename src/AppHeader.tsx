import { useState, useEffect } from 'react'
import LangToggle from './LangToggle'
import { useLanguage } from './i18n/LanguageContext'
import { useTheme } from './i18n/ThemeContext'
import './AppHeader.css'

interface Props {
  current: 'dashboard' | 'map' | 'check' | 'insights' | 'country'
}

function AppHeader({ current }: Props) {
  const { t } = useLanguage()
  const [menuOpen, setMenuOpen] = useState(false)

  const closeMenu = () => setMenuOpen(false)

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [menuOpen])

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <a href="/" className="app-brand">
          <div className="app-brand-icon">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M2 15 Q6 5 10 10 Q14 15 18 5" stroke="#1a1815" strokeWidth="2.5" strokeLinecap="round"/>
              <circle cx="2" cy="15" r="1.5" fill="rgba(0,0,0,0.15)"/>
              <circle cx="18" cy="5"  r="1.5" fill="rgba(0,0,0,0.15)"/>
            </svg>
          </div>
          <div>
            <div className="app-brand-title">{t('app.name')}</div>
            <div className="app-brand-sub">{t('app.tagline')}</div>
          </div>
        </a>

        <nav className="app-nav">
          <a
            href="/dashboard"
            className={`app-nav-link${current === 'dashboard' ? ' active' : ''}`}
          >
            {t('nav.dashboard')}
          </a>
          <a
            href="/check"
            className={`app-nav-link${current === 'check' ? ' active' : ''}`}
          >
            {t('nav.check')}
          </a>
          <a
            href="/map"
            className={`app-nav-link${current === 'map' ? ' active' : ''}`}
          >
            {t('nav.map')}
          </a>
          <a
            href="/insights"
            className={`app-nav-link${current === 'insights' ? ' active' : ''}`}
          >
            {t('nav.insights')}
          </a>
          <a
            href="/country"
            className={`app-nav-link${current === 'country' ? ' active' : ''}`}
          >
            {t('nav.country')}
          </a>
        </nav>

        <div className="app-header-actions">
          <LangToggle />
          <ThemeToggle />
          <button
            className={`app-hamburger${menuOpen ? ' open' : ''}`}
            onClick={() => setMenuOpen(o => !o)}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
          >
            <span className="app-hamburger-bar" />
            <span className="app-hamburger-bar" />
            <span className="app-hamburger-bar" />
          </button>
        </div>
      </div>

      {/* Mobile nav overlay */}
      <div
        className={`app-mobile-overlay${menuOpen ? ' open' : ''}`}
        onClick={closeMenu}
      />
      <nav className={`app-mobile-nav${menuOpen ? ' open' : ''}`}>
        <div className="app-mobile-nav-inner">
          <a href="/dashboard" className={`app-mobile-link${current === 'dashboard' ? ' active' : ''}`} onClick={closeMenu}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
            {t('nav.dashboard')}
          </a>
          <a href="/check" className={`app-mobile-link${current === 'check' ? ' active' : ''}`} onClick={closeMenu}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
            {t('nav.check')}
          </a>
          <a href="/map" className={`app-mobile-link${current === 'map' ? ' active' : ''}`} onClick={closeMenu}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
            {t('nav.map')}
          </a>
          <a href="/insights" className={`app-mobile-link${current === 'insights' ? ' active' : ''}`} onClick={closeMenu}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>
            {t('nav.insights')}
          </a>
          <a href="/country" className={`app-mobile-link${current === 'country' ? ' active' : ''}`} onClick={closeMenu}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>
            {t('nav.country')}
          </a>
        </div>
      </nav>
    </header>
  )
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  return (
    <button
      className="theme-toggle"
      onClick={toggleTheme}
      aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
    >
      {theme === 'light' ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5"/>
          <line x1="12" y1="1" x2="12" y2="3"/>
          <line x1="12" y1="21" x2="12" y2="23"/>
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
          <line x1="1" y1="12" x2="3" y2="12"/>
          <line x1="21" y1="12" x2="23" y2="12"/>
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
        </svg>
      )}
    </button>
  )
}

export default AppHeader
