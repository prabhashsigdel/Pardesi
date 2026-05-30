import { useState } from 'react'
import AppHeader from './AppHeader'
import { useLanguage } from './i18n/LanguageContext'
import './CheckPage.css'

const countries = ['Qatar', 'UAE', 'Saudi Arabia', 'Malaysia', 'Kuwait', 'Oman', 'Bahrain', 'Iran', 'Iraq', 'South Korea', 'Japan', 'Cyprus', 'Turkey', 'Jordan', 'Lebanon']

export default function CheckPage() {
  const { t } = useLanguage()
  const [recruiter, setRecruiter] = useState('')
  const [destination, setDestination] = useState('')
  const [wage, setWage] = useState('')
  const [checking, setChecking] = useState(false)
  const [done, setDone] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!recruiter.trim() || !destination) return
    setChecking(true)
    setTimeout(() => {
      setChecking(false)
      setDone(true)
    }, 1500)
  }

  const handleReset = () => {
    setRecruiter('')
    setDestination('')
    setWage('')
    setDone(false)
  }

  return (
    <div className="check-page">
      <AppHeader current="check" />

      <main className="check-main">
        <div className="check-inner">
          <div className="check-hero">
            <h1>{t('check.title')}</h1>
            <p>{t('check.subtitle')}</p>
          </div>

          <div className="check-layout">
            <div className="check-form-card">
              <form onSubmit={handleSubmit} className="check-form">
                <div className="check-field">
                  <label>{t('check.recruiter')}</label>
                  <input
                    type="text"
                    value={recruiter}
                    onChange={e => setRecruiter(e.target.value)}
                    placeholder={t('check.recruiter.placeholder')}
                    required
                  />
                </div>

                <div className="check-field">
                  <label>{t('check.destination')}</label>
                  <select
                    value={destination}
                    onChange={e => setDestination(e.target.value)}
                    required
                  >
                    <option value="">{t('check.destination.placeholder')}</option>
                    {countries.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="check-field">
                  <label>{t('check.wage')}</label>
                  <input
                    type="number"
                    value={wage}
                    onChange={e => setWage(e.target.value)}
                    placeholder={t('check.wage.placeholder')}
                    min="0"
                  />
                </div>

                <button
                  type="submit"
                  className="check-btn"
                  disabled={checking || !recruiter.trim() || !destination}
                >
                  {checking ? t('check.btn.loading') : t('check.btn')}
                </button>
              </form>
            </div>

            <div className="check-results-card">
              {!done ? (
                <div className="check-results-empty">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <p>{t('check.no.data')}</p>
                  <span>{t('check.no.data.desc')}</span>
                </div>
              ) : (
                <div className="check-results">
                  <div className="check-results-header">
                    <h3>{t('check.results')}</h3>
                    <button className="check-reset-btn" onClick={handleReset}>
                      {t('lang.switch') === 'नेपाली' ? 'नयाँ जाँच' : 'New Check'}
                    </button>
                  </div>
                  <p className="check-results-desc">{t('check.results.desc')}</p>

                  <div className="check-result-rows">
                    <div className="check-result-row">
                      <span className="check-result-label">{t('check.legitimacy')}</span>
                      <span className="check-result-badge check-badge--suspended">{t('check.suspended')}</span>
                    </div>
                    <div className="check-result-row">
                      <span className="check-result-label">{t('check.safety')}</span>
                      <span className="check-result-badge check-badge--dangerous">{t('check.dangerous')}</span>
                    </div>
                    <div className="check-result-row">
                      <span className="check-result-label">{t('check.wagegap')}</span>
                      <span className="check-result-badge check-badge--wage">NPR 28,000</span>
                    </div>
                    <div className="check-result-row">
                      <span className="check-result-label">{t('check.alternative')}</span>
                      <span className="check-result-alt">{t('check.sample.route')}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
