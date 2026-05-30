import LangToggle from './LangToggle'
import { useLanguage } from './i18n/LanguageContext'
import './AppHeader.css'

interface Props {
  current: 'dashboard' | 'map' | 'check' | 'insights'
}

function AppHeader({ current }: Props) {
  const { t } = useLanguage()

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
        </nav>

        <div className="app-header-actions">
          <LangToggle />
        </div>
      </div>
    </header>
  )
}

export default AppHeader
