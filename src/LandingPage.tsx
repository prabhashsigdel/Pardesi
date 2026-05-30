import WorldMapDashboard from './WorldMapDashboard'
import LangToggle from './LangToggle'
import { useLanguage } from './i18n/LanguageContext'
import './LandingPage.css'

function LandingPage() {
  const { t } = useLanguage()

  return (
    <div className="landing-page">
      {/* ── Navigation ── */}
      <header className="lp-header">
        <div className="lp-header-inner">
          <div className="lp-brand">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span>{t('app.name')}</span>
          </div>
          <nav className="lp-nav">
            <a href="#about" className="lp-nav-link">{t('about')}</a>
            <a href="#how-it-works" className="lp-nav-link">{t('how.it.works')}</a>
            <a href="#resources" className="lp-nav-link">{t('resources')}</a>
            <a href="/map" className="lp-nav-link">{t('migration.map')}</a>
            <a href="/check" className="lp-nav-link">{t('nav.check')}</a>
            <LangToggle />
            <a href="/dashboard" className="lp-btn lp-btn--primary lp-btn--sm">{t('hero.view.dashboard')}</a>
          </nav>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="lp-hero">
        <div className="lp-hero-inner">
          <h1 className="lp-hero-title">
            {t('hero.title')}<br />
            <span className="lp-hero-em">{t('hero.title.em')}</span>
          </h1>
          <p className="lp-hero-sub">
            {t('hero.sub')}
          </p>
          <div className="lp-hero-actions">
            <a href="/dashboard" className="lp-btn lp-btn--primary lp-btn--lg">
              {t('hero.view.dashboard')}
            </a>
            <a href="#how-it-works" className="lp-btn lp-btn--outline lp-btn--lg">
              {t('hero.learn.more')}
            </a>
          </div>
        </div>
      </section>

      {/* ── Problem ── */}
      <section className="lp-section" id="about">
        <div className="lp-section-inner">
          <div className="lp-section-header">
            <h2>The reality gap</h2>
            <p>
              Every year, hundreds of thousands of Nepalis migrate abroad for work.
              Most rely on a single source of information: the broker who profits
              from their departure. The data that could protect them exists&mdash;but
              it is scattered across government portals no first-time migrant can navigate.
            </p>
          </div>

          <div className="lp-stats">
            <div className="lp-stat">
              <div className="lp-stat-num">NPR 80,000</div>
              <div className="lp-stat-label">
                charged by a broker to Ram versus the legal cap of <strong>NPR&nbsp;10,000</strong>
              </div>
            </div>
            <div className="lp-stat">
              <div className="lp-stat-num">580</div>
              <div className="lp-stat-label">
                manpower agencies <strong>suspended for fraud</strong> by Nepal&rsquo;s DoFE in 2024 alone
              </div>
            </div>
            <div className="lp-stat">
              <div className="lp-stat-num">60%</div>
              <div className="lp-stat-label">
                wage deception&mdash;the broker promised NPR&nbsp;45,000 but the real median is <strong>NPR&nbsp;28,000</strong>
              </div>
            </div>
            <div className="lp-stat">
              <div className="lp-stat-num lp-stat-num--red">1,346</div>
              <div className="lp-stat-label">
                Nepali migrant workers <strong>did not come home</strong> last year
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Solution / What it does ── */}
      <section className="lp-section lp-section--alt" id="how-it-works">
        <div className="lp-section-inner">
          <div className="lp-section-header">
            <h2>What The Bridge does</h2>
            <p>
              One tool that answers the question every worker deserves to ask:<br />
              <em>&ldquo;Is this destination and this agency actually safe and fair&mdash;and if not, where should I go instead?&rdquo;</em>
            </p>
          </div>

          <div className="lp-phases">
            {/* Phase 1 */}
            <div className="lp-phase-card">
              <div className="lp-phase-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div className="lp-phase-tag lp-phase-tag--pre">Before leaving</div>
              <h3>Pre-Check &mdash; The Truth Engine</h3>
              <p>Check an agency against the official DoFE registry. Get a destination safety score. Compare promised wages against ILO data. Find safer alternative routes.</p>
              <ul className="lp-phase-list">
                <li>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  Recruiter legitimacy check
                </li>
                <li>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  Destination safety scoring
                </li>
                <li>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  Wage reality comparison
                </li>
                <li>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  Alternative route advisor
                </li>
              </ul>
            </div>

            {/* Phase 2 */}
            <div className="lp-phase-card">
              <div className="lp-phase-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div className="lp-phase-tag lp-phase-tag--while">While abroad</div>
              <h3>Send Money Smart</h3>
              <p>Keep families in Nepal connected to remittances with real-time tracking, SMS detection, and the cheapest legal transfer routes.</p>
              <ul className="lp-phase-list">
                <li>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  Remittance SMS detection
                </li>
                <li>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  Shared family dashboard
                </li>
                <li>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  Cheapest corridor router
                </li>
              </ul>
            </div>

            {/* Phase 3 */}
            <div className="lp-phase-card">
              <div className="lp-phase-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <div className="lp-phase-tag lp-phase-tag--coming">Coming home</div>
              <h3>The Skill Bridge</h3>
              <p>Turn overseas experience into domestic opportunity. Map your skills, translate them to Nepal&rsquo;s occupational codes, and match with local jobs.</p>
              <ul className="lp-phase-list">
                <li>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  Experience mapping
                </li>
                <li>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  NOC code translation
                </li>
                <li>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  Skill profile &amp; job matching
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── How it works / Data flow ── */}
      <section className="lp-section" id="resources">
        <div className="lp-section-inner">
          <div className="lp-section-header">
            <h2>How it works</h2>
            <p>We combine four public data sources to produce clear, actionable answers&mdash;every time outperforming the broker&rsquo;s word.</p>
          </div>

          <div className="lp-flow">
            <div className="lp-flow-card">
              <h4>Data sources</h4>
              <div className="lp-flow-tags">
                <span className="lp-tag">Nepal DoFE registry</span>
                <span className="lp-tag">ACLED conflict events</span>
                <span className="lp-tag">ILO wage datasets</span>
                <span className="lp-tag">World Bank remittance prices</span>
              </div>
            </div>
            <div className="lp-flow-arrow">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>
            </div>
            <div className="lp-flow-card">
              <h4>What you get</h4>
              <div className="lp-flow-tags">
                <span className="lp-tag">Recruiter risk score</span>
                <span className="lp-tag">Destination safety score</span>
                <span className="lp-tag">Wage reality gap</span>
                <span className="lp-tag">Cheapest remittance route</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Global Reach Map ── */}
      <section className="lp-section lp-map-section">
        <div className="lp-section-inner lp-map-inner">
          <div className="lp-section-header" style={{ marginBottom: 28 }}>
            <h2>Global reach, local impact</h2>
            <p>
              Migrant workers from Nepal travel to destinations across the world.
              The Bridge connects them with verified data&mdash;wherever they go.
            </p>
          </div>
          <div className="lp-map-wrapper">
            <WorldMapDashboard />
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="lp-cta">
        <div className="lp-cta-inner">
          <h2>Ready to see it in action?</h2>
          <p>Explore the dashboard and see how verified data can change a worker&rsquo;s future.</p>
          <a href="/dashboard" className="lp-btn lp-btn--primary lp-btn--lg">View Dashboard</a>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <div className="lp-footer-brand">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span>The Bridge</span>
          </div>
          <p className="lp-footer-text">
            Built for DataForGood Nepal Hackathon 2026 &mdash; Track 9: Migrant Workers and Remittance Economy
          </p>
        </div>
      </footer>
    </div>
  )
}

export default LandingPage
