import AppHeader from './AppHeader'
import { Link } from 'react-router-dom'
import { useLanguage } from './i18n/LanguageContext'
import { getAgencyStats, getNationalStats, getRemittanceCosts } from './data/loadData'
import { WAGE_COUNTRY_COUNT } from './data/wages'
import './DashboardLayout.css'

// ── Data types ──
interface DashboardData {
  stats: {
    migrantsAssisted: number
    activeCases: number
    pendingAlerts: number
    resources: number
  }
  resources: string[]
  updates: { text: string; time: string;  type: 'green' | 'blue' | 'amber' | 'purple' | 'red' }[]
}

function DashboardLayout() {
  const { t } = useLanguage()

  // Dashboard stats: computed from real datasets
  const agencyStats = getAgencyStats()
  const national = getNationalStats()
  const totalApprovals = national.newApprovals
  const totalDeaths = national.deaths
  const notRecruiting = agencyStats.notRecruiting
  const remittance = getRemittanceCosts()

  const data: DashboardData = {
    stats: {
      migrantsAssisted: totalApprovals,
      activeCases: totalDeaths,
      pendingAlerts: notRecruiting,
      resources: 4,
    },
    resources: [
      'DoFE Agency Registry: ' + agencyStats.total + ' agencies listed',
      'ILO wage data: legal minimum wages and average pay by type of job, ' + WAGE_COUNTRY_COUNT + ' destinations',
      'World Bank remittance prices: ' + remittance.length + ' corridors, data as of ' + (remittance[0]?.period ?? ''),
      'Worker Death Records: Foreign Employment Board, 2008/09 to ' + national.year + ', by cause and destination',
    ],
    updates: [
      { text: notRecruiting + ' agencies in the DoFE register are blocked, suspended or not renewed and may not send workers. Check yours before signing', time: 'DoFE', type: 'amber' as const },
      { text: totalDeaths.toLocaleString() + ' Nepali worker deaths abroad reported to the Foreign Employment Board in ' + national.year, time: national.year, type: 'red' as const },
      { text: 'Sending $200 home costs ' + remittance[0]?.avgCostPct + '% from ' + remittance[0]?.sendingCountry + ' up to ' + remittance[remittance.length - 1]?.avgCostPct + '% from ' + remittance[remittance.length - 1]?.sendingCountry + ' (World Bank, ' + remittance[0]?.period + ')', time: 'World Bank', type: 'green' as const },
      { text: agencyStats.total + ' agencies in registry. Search yours on the Truth Check page', time: 'DoFE', type: 'purple' as const },
      { text: totalApprovals.toLocaleString() + ' new labour approvals for foreign employment in ' + national.year + ' (renewals not included)', time: 'DoFE ' + national.year, type: 'blue' as const },
    ],
  }

  const hasResources = true
  const hasUpdates = true
  const hasStats = true

  return (
    <div className="dashboard-page">
      <AppHeader current="dashboard" />

      {/* Main content */}
      <main className="dashboard-main">
        <div className="content-inner">
          {/* Page heading */}
          <div className="page-heading">
            <h2>{t('dashboard.welcome')}</h2>
            <p>{t('dashboard.overview')}</p>
            <Link to="/check" className="dash-check-btn">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              {t('nav.check')}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </Link>
          </div>

          {/* Stats cards */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon stat-icon--blue">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div className="stat-info">
                <span className="stat-value">{hasStats ? data.stats.migrantsAssisted.toLocaleString() : <span className="skeleton skeleton--text" />}</span>
                <span className="stat-label">{t('dashboard.migrants')}</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon stat-icon--green">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              </div>
              <div className="stat-info">
                <span className="stat-value">{hasStats ? data.stats.activeCases.toLocaleString() : <span className="skeleton skeleton--text" />}</span>
                <span className="stat-label">{t('dashboard.cases')}</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon stat-icon--amber">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
              </div>
              <div className="stat-info">
                <span className="stat-value">{hasStats ? data.stats.pendingAlerts.toLocaleString() : <span className="skeleton skeleton--text" />}</span>
                <span className="stat-label">{t('dashboard.alerts')}</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon stat-icon--purple">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
              </div>
              <div className="stat-info">
                <span className="stat-value">{hasStats ? data.stats.resources.toLocaleString() : <span className="skeleton skeleton--text" />}</span>
                <span className="stat-label">{t('dashboard.resources')}</span>
              </div>
            </div>
          </div>

          {/* Two-column section */}
          <div className="content-grid">
            <div className="card">
              <div className="card-header">
                <h3>{t('dashboard.quick')}</h3>
              </div>
              {hasResources ? (
                <ul className="resource-list">
                  {data.resources.map((item, i) => (
                    <li key={i}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                      {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty-state">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                    <polyline points="13 2 13 9 20 9" />
                  </svg>
                  <p>{t('dashboard.no.resources')}</p>
                  <span>{t('dashboard.no.resources.desc')}</span>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h3>{t('dashboard.recent')}</h3>
              </div>
              {hasUpdates ? (
                <div className="update-list">
                  {data.updates.map((item, i) => (
                    <div key={i} className="update-item">
                      <div className={`update-dot update-dot--${item.type}`} />
                      <div>
                        <p className="update-text">{item.text}</p>
                        <span className="update-time">{item.time}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  <p>{t('dashboard.no.updates')}</p>
                  <span>{t('dashboard.no.updates.desc')}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="dashboard-footer">
        <p>&copy; 2026 Safe Migration Dashboard. All rights reserved.</p>
      </footer>
    </div>
  )
}

export default DashboardLayout
