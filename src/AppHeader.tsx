import LangToggle from './LangToggle'
import { useLanguage } from './i18n/LanguageContext'
import './AppHeader.css'

interface Props {
  current: 'dashboard' | 'map' | 'check'
}

function AppHeader({ current }: Props) {
  const { t } = useLanguage()

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <a href="/" className="app-brand">
          <div className="app-brand-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div>
            <div className="app-brand-title">{t('app.name')}</div>
            <div className="app-brand-sub">{t('app.tagline')}</div>
          </div>
        </a>

        <nav className="app-nav">
          <a
            href="/check"
            className={`app-nav-link${current === 'check' ? ' active' : ''}`}
          >
            {t('nav.check')}
          </a>
          <a
            href="/dashboard"
            className={`app-nav-link${current === 'dashboard' ? ' active' : ''}`}
          >
            {t('nav.dashboard')}
          </a>
          <a
            href="/map"
            className={`app-nav-link${current === 'map' ? ' active' : ''}`}
          >
            {t('nav.map')}
          </a>
        </nav>

        <div className="app-header-actions">
          <LangToggle />
        </div>
      </div>
    </header>
  )
}

export default AppHeader
