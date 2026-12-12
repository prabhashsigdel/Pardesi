import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import WorldMapDashboard from './WorldMapDashboard'
import LangToggle from './LangToggle'
import { useLanguage } from './i18n/LanguageContext'
import { getAgencyStats, getRemittanceCosts, getAggregatedDeathsByCause } from './data/loadData'
import './LandingPage.css'

const destinations = [
  { flag: 'QA', name: 'Qatar',        score: 74, cls: 'safe' },
  { flag: 'IR', name: 'Iran',         score: 22, cls: 'risk' },
  { flag: 'AE', name: 'UAE',          score: 68, cls: 'safe' },
  { flag: 'MY', name: 'Malaysia',     score: 61, cls: 'safe' },
  { flag: 'SA', name: 'Saudi Arabia', score: 55, cls: 'warn' },
  { flag: 'KW', name: 'Kuwait',       score: 52, cls: 'warn' },
]

function LandingPage() {
  const { lang, t } = useLanguage()

  const agencyStats = getAgencyStats()
  const remittanceCosts = getRemittanceCosts()
  const deathCauses = getAggregatedDeathsByCause()
  const totalDeaths = deathCauses.reduce((s, c) => s + c.deaths, 0)

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('visible')
          observer.unobserve(e.target)
        }
      })
    }, { threshold: 0.12 })
    document.querySelectorAll('.fade-up').forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="lp">
      {/* ── NAV ── */}
      <nav className="lp-navbar">
        <div className="lp-nav-brand">
          <div className="lp-logo-mark">
            <svg viewBox="0 0 20 20" fill="none">
              <path d="M2 15 Q6 5 10 10 Q14 15 18 5" stroke="#D4A04A" strokeWidth="2.5" strokeLinecap="round"/>
              <circle cx="2" cy="15" r="1.5" fill="rgba(0,0,0,0.15)"/>
              <circle cx="18" cy="5"  r="1.5" fill="rgba(0,0,0,0.15)"/>
            </svg>
          </div>
          {t('app.name')}
          <span className="lp-nav-np">· {lang === 'ne' ? 'परदेसी' : 'pardesi'}</span>
        </div>
        <div className="lp-nav-center">
          <a className="lp-nav-link" href="#how">{t('how.it.works')}</a>
          <a className="lp-nav-link" href="#features">{lang === 'ne' ? 'सुविधाहरू' : 'Features'}</a>
          <a className="lp-nav-link" href="#data">{lang === 'ne' ? 'डेटा स्रोत' : 'Data'}</a>
        </div>
        <div className="lp-nav-right">
          <LangToggle />
          <Link to="/check" className="lp-nav-cta">{lang === 'ne' ? 'जाँच गर्नुहोस् →' : 'Check your plan →'}</Link>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section className="lp-hero">
        <div className="lp-hero-bg" />
        <div className="lp-hero-inner">
          <div className="lp-hero-eyebrow">
            <div className="lp-eyebrow-pip" />
            DataForGood Nepal · Track 9 · Migrant Worker Safety
          </div>

          <div>
            <h1 className="lp-hero-title">
              {lang === 'ne' ? 'जानुअघि' : 'Know the'} <span className="lp-hero-highlight">{lang === 'ne' ? 'सत्य' : 'truth'}</span><br />
              {lang === 'ne' ? 'जान्नुस्।' : 'before you go.'}
            </h1>
            <div className="lp-hero-np">{lang === 'ne' ? 'साँचो जानकारी, तपाईंको हातमा' : 'The data your broker hides, in your hands.'}</div>
          </div>

          <p className="lp-hero-sub">
            {lang === 'ne'
              ? 'तपाईंको दलालले तपाईंलाई विश्वास गर्न चाहन्छ। हामी तपाईंलाई त्यो डेटा दिन्छौं जुन उसले तपाईंलाई देखाउन चाहँदैन — एजेन्सीको इजाजत र कारबाहीको रेकर्ड, वास्तविक तलब, गन्तव्य सुरक्षा स्कोर, र पैसा पठाउने सबैभन्दा सस्तो तरिका।'
              : 'Your broker wants you to trust him. We give you the data he doesn\'t want you to see — agency licence and action records, real wages, destination safety scores, and the cheapest way to send money home.'}
          </p>

          <div className="lp-hero-actions">
            <Link to="/check" className="lp-btn-primary">
              {lang === 'ne' ? 'जाँच गर्नुहोस्' : 'Check your plan'}
              <span className="lp-btn-np">· {lang === 'ne' ? 'जाँच गर्नुस्' : 'free'}</span>
            </Link>
            <a href="#how" className="lp-btn-ghost">{lang === 'ne' ? 'कसरी काम गर्छ हेर्नुहोस्' : 'See how it works'}</a>
          </div>

          <div className="lp-stat-strip">
            <div className="lp-stat-cell">
              <div className="lp-stat-n red">1,346</div>
              <div className="lp-stat-l">{lang === 'ne' ? 'गत वर्ष नेपाली फर्किएनन्' : 'Nepalis didn\'t come home last year'}</div>
            </div>
            <div className="lp-stat-cell">
              <div className="lp-stat-n amber">{agencyStats.notRecruiting.toLocaleString()}</div>
              <div className="lp-stat-l">{lang === 'ne' ? 'DoFE दर्ता अनुसार कामदार पठाउन नपाउने एजेन्सी' : 'agencies not allowed to send workers (DoFE register)'}</div>
            </div>
            <div className="lp-stat-cell">
              <div className="lp-stat-n amber">रु 80K</div>
              <div className="lp-stat-l">{lang === 'ne' ? 'दलालहरूद्वारा लिइने अवैध शुल्क' : 'average illegal fee charged by brokers'}</div>
            </div>
            <div className="lp-stat-cell">
              <div className="lp-stat-n green">{lang === 'ne' ? 'नि:शुल्क' : 'Free'}</div>
              <div className="lp-stat-l">{lang === 'ne' ? 'लगइन छैन। शुल्क छैन। सत्य मात्र।' : 'No login. No fee. Just the truth.'}</div>
            </div>
          </div>
        </div>

        <div className="lp-scroll-cue">
          <svg viewBox="0 0 16 16" fill="none"><path d="M8 3v10M4 9l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          {lang === 'ne' ? 'तल स्क्रोल गर्नुहोस्' : 'Scroll'}
        </div>
      </section>

      {/* ── TICKER ── */}
      <div className="lp-ticker-wrap" aria-hidden="true">
        <div className="lp-ticker-inner">
          {destinations.map(d => (
            <span key={d.name} className="lp-ticker-item">
              <span className="lp-t-flag">{d.flag} {d.name}</span>
              <span className={`lp-t-${d.cls}`}>{d.score}/100</span>
              {d.cls === 'safe' && ' · Bilateral agreement'}
              {d.cls === 'risk' && ' · No bilateral agreement'}
              {d.cls === 'warn' && ' · Limited agreement'}
            </span>
          ))}
          <span className="lp-ticker-item"><span className="lp-t-warn"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{verticalAlign:'middle',marginRight:2}}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> Legal fee cap</span> रु 10,000</span>
          <span className="lp-ticker-item"><span className="lp-t-safe">ILO median</span> Construction Qatar: रु 38,500/mo</span>
          {destinations.map(d => (
            <span key={`${d.name}-2`} className="lp-ticker-item">
              <span className="lp-t-flag">{d.flag} {d.name}</span>
              <span className={`lp-t-${d.cls}`}>{d.score}/100</span>
              {d.cls === 'safe' && ' · Bilateral agreement'}
              {d.cls === 'risk' && ' · No bilateral agreement'}
              {d.cls === 'warn' && ' · Limited agreement'}
            </span>
          ))}
          <span className="lp-ticker-item"><span className="lp-t-warn"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{verticalAlign:'middle',marginRight:2}}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> Legal fee cap</span> रु 10,000</span>
          <span className="lp-ticker-item"><span className="lp-t-safe">ILO median</span> Construction Qatar: रु 38,500/mo</span>
        </div>
      </div>

      {/* ── HOW IT WORKS ── */}
      <div id="how">
        <div className="lp-section">
          <div className="lp-section-label fade-up">{lang === 'ne' ? 'कसरी काम गर्छ' : 'How it works'}</div>
          <div className="lp-section-title fade-up">{lang === 'ne' ? 'तीन चरण। एउटा स्पष्ट जवाफ।' : 'Three steps.'} <strong>{lang === 'ne' ? '' : 'One clear answer.'}</strong></div>
          <div className="lp-how-grid">
            <div className="lp-how-item fade-up">
              <div className="lp-how-num">01</div>
              <div className="lp-how-icon" style={{ background: '#FAEEDA' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7A4D00" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              </div>
              <div className="lp-how-item-title">{lang === 'ne' ? 'तपाईं आफ्नो योजना भर्नुहोस्' : 'You fill in your plan'}</div>
              <div className="lp-how-item-np">{lang === 'ne' ? 'योजना भर्नुस्' : 'Fill in your plan'}</div>
              <div className="lp-how-item-desc">{lang === 'ne' ? 'एजेन्सीको नाम, गन्तव्य, कामको प्रकार, र दलालले प्रतिज्ञा गरेको तलब। कुनै खाता आवश्यक छैन।' : 'Agency name, destination, job type, and what the broker promised you. No account needed.'}</div>
            </div>
            <div className="lp-how-item fade-up">
              <div className="lp-how-num">02</div>
              <div className="lp-how-icon" style={{ background: '#E6F1FB' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#185FA5" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
              </div>
              <div className="lp-how-item-title">{lang === 'ne' ? 'हामी चार डेटाबेस जाँच्छौं' : 'We check four databases'}</div>
              <div className="lp-how-item-np">{lang === 'ne' ? 'डेटाबेस जाँच' : 'Database check'}</div>
              <div className="lp-how-item-desc">{lang === 'ne' ? 'Nepal DoFE एजेन्सी रजिस्ट्री, ILO तलब डेटा, ACLED द्वन्द्व घटनाहरू, र World Bank रेमिट्यान्स मूल्यहरू — सेकेन्डमा तुलना।' : 'Nepal DoFE agency registry, ILO wage data, ACLED conflict events, and World Bank remittance prices — compared in seconds.'}</div>
            </div>
            <div className="lp-how-item fade-up">
              <div className="lp-how-num">03</div>
              <div className="lp-how-icon" style={{ background: '#EAF3DE' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#27500A" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <div className="lp-how-item-title">{lang === 'ne' ? 'तपाईं सत्य जान्नुहुन्छ' : 'You get the truth'}</div>
              <div className="lp-how-item-np">{lang === 'ne' ? 'सत्य जान्नुस्' : 'Get the truth'}</div>
              <div className="lp-how-item-desc">{lang === 'ne' ? 'सुरक्षा स्कोर, चेतावनी संकेत, वास्तविक तलब बनाम प्रतिज्ञा गरिएको, आवश्यक भए सुरक्षित विकल्पहरू।' : 'Safety score, warning flags, real wage vs what you were promised, safer alternatives if needed.'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── PROBLEM ── */}
      <div className="lp-problem-section">
        <div className="lp-problem-inner">
          <div className="lp-problem-left">
            <div className="lp-section-label" style={{ color: 'rgba(255,255,255,0.35)' }}>{lang === 'ne' ? 'वास्तविकता अन्तर' : 'The reality gap'}</div>
            <h2 className="lp-section-title" style={{ color: '#fff', marginBottom: 24 }}>{lang === 'ne' ? 'राम अन्धो निर्णय गर्न लागेका थिए।' : 'Ram was about to make a'} <strong>{lang === 'ne' ? '' : 'blind choice.'}</strong></h2>
            <p>{lang === 'ne' ? 'राम २७ वर्षका, सिन्धुपाल्चोकका। उनले तीन आफन्तबाट रु ८०,००० सापटी लिए र पूरै नपढी कागजातमा हस्ताक्षर गरे — किनकि एक दलालले उनलाई इरानमा रु ४५,००० महिना कमाउने बताएको थियो।' : 'Ram is 27, from Sindhupalchok. He borrowed NPR 80,000 from three relatives and signed paperwork he couldn\'t fully read — because a broker told him he\'d earn NPR 45,000 a month in Iran.'}</p>
            <p>{lang === 'ne' ? 'उनलाई जोगाउने डेटा अवस्थित थियो। तर यो सरकारी पोर्टलहरूमा छरिएको थियो जुन कुनै पहिलो पटक आप्रवासीले नेभिगेट गर्न सक्दैन।' : 'The data to protect him existed. It was scattered across government portals no first-time migrant can navigate.'}</p>
            <p style={{ marginTop: 8 }}>{lang === 'ne' ? '७४१,००० नेपालीले गत वर्ष रामको निर्णय दोहोर्याए। १,३४६ घर फर्किएनन्।' : '741,000 Nepalis made Ram\'s decision last year. 1,346 didn\'t come home.'}</p>
          </div>
          <div className="lp-problem-right">
            <div className="lp-problem-row">
              <div className="lp-problem-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v12M6 12h12"/></svg>
            </div>
              <div><div className="lp-problem-row-title">{lang === 'ne' ? 'अवैध भर्ना शुल्क' : 'Illegal recruitment fee'}</div><div className="lp-problem-row-desc">{lang === 'ne' ? 'कानुनी सीमा NPR १०,०००। रामलाई ८ गुणा बढी लगाइयो।' : 'Legal cap is रु 10,000. Ram was charged 8× that.'}</div></div>
              <div className="lp-val-red">8×</div>
            </div>
            <div className="lp-problem-row">
              <div className="lp-problem-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/></svg>
            </div>
              <div><div className="lp-problem-row-title">{lang === 'ne' ? 'इजाजतपत्र रोकिएको एजेन्सी' : 'Agency licence blocked'}</div><div className="lp-problem-row-desc">{lang === 'ne' ? 'रामको एजेन्सीको इजाजतपत्र DoFE ले रोकेको छ।' : 'DoFE has blocked the licence of Ram\'s agency.'}</div></div>
              <div className="lp-val-red">{lang === 'ne' ? 'रोकिएको' : 'Blocked'}</div>
            </div>
            <div className="lp-problem-row">
              <div className="lp-problem-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
            </div>
              <div><div className="lp-problem-row-title">{lang === 'ne' ? 'तलब धोखाधडी' : 'Wage deception'}</div><div className="lp-problem-row-desc">{lang === 'ne' ? 'ILO मध्यक रु २८,००० — प्रतिज्ञा गरिएको रु ४५,००० होइन।' : 'ILO median is NPR 28,000 — not the NPR 45,000 promised.'}</div></div>
              <div className="lp-val-amber">−38%</div>
            </div>
            <div className="lp-problem-row">
              <div className="lp-problem-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            </div>
              <div><div className="lp-problem-row-title">{lang === 'ne' ? 'खतरनाक गन्तव्य' : 'Dangerous destination'}</div><div className="lp-problem-row-desc">{lang === 'ne' ? 'इरान: सक्रिय द्वन्द्व क्षेत्र, सीमित दूतावास, द्विपक्षीय सम्झौता छैन।' : 'Iran: active conflict zones, limited embassy, no bilateral agreement.'}</div></div>
              <div className="lp-val-red">22/100</div>
            </div>
            <div className="lp-problem-row">
              <div className="lp-problem-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2"><rect x="1" y="9" width="22" height="3"/><path d="M12 6V2M8 6V2M16 6V2M2 18h20v4H2z"/></svg>
            </div>
              <div><div className="lp-problem-row-title">{lang === 'ne' ? 'रेमिट्यान्स अवरुद्ध' : 'Blocked remittances'}</div><div className="lp-problem-row-desc">{lang === 'ne' ? 'प्रतिबन्धले IME प्रयोग गर्न सकिँदैन। परिवार आर्थिक रूपमा अन्धो हुनेछ।' : 'Sanctions block IME. His wife will be financially blind.'}</div></div>
              <div className="lp-val-red">{lang === 'ne' ? 'हुन्डी मात्र' : 'Hundi only'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── FEATURES ── */}
      <div id="features">
        <div className="lp-features-section">
          <div className="lp-section-label fade-up">{lang === 'ne' ? 'Pardesi ले के दिन्छ' : 'What Pardesi gives you'}</div>
          <div className="lp-section-title fade-up">{lang === 'ne' ? 'तपाईंको दलालले तपाईंलाई' : 'Everything your broker'} <strong>{lang === 'ne' ? 'देखाउन नचाहेको सबै कुरा।' : 'doesn\'t want you to know.'}</strong></div>
          <div className="lp-features-grid">
            <div className="lp-feature-card fade-up">
              <div className="lp-feature-icon" style={{ background: '#FCEBEB' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E24B4A" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
              </div>
              <div className="lp-feature-tag" style={{ background: '#FCEBEB', color: '#E24B4A' }}>{lang === 'ne' ? 'जानुअघि' : 'Before you leave'}</div>
              <div className="lp-feature-title">{lang === 'ne' ? 'एजेन्सी इजाजत र रेकर्ड जाँच' : 'Agency licence and record check'}</div>
              <div className="lp-feature-desc">{lang === 'ne' ? 'तपाईंको एजेन्सीको इजाजत DoFE दर्तामा जाँच गर्छ, र मितिसहित DoFE का कारबाही र समाचार स्रोतसहित देखाउँछ।' : 'Checks your agency\'s licence in the DoFE register and lists dated DoFE actions and news reports, each with its source.'}</div>
            </div>
            <div className="lp-feature-card fade-up">
              <div className="lp-feature-icon" style={{ background: '#FAEEDA' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7A4D00" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              </div>
              <div className="lp-feature-tag" style={{ background: '#FAEEDA', color: '#7A4D00' }}>{lang === 'ne' ? 'जानुअघि' : 'Before you leave'}</div>
              <div className="lp-feature-title">{lang === 'ne' ? 'गन्तव्य सुरक्षा स्कोर' : 'Destination safety score'}</div>
              <div className="lp-feature-desc">{lang === 'ne' ? 'द्वन्द्व डेटा, यात्रा सल्लाह, मृत्यु तथ्याङ्क र दूतावास कभरेज ०–१०० स्कोरमा।' : 'Conflict data, travel advisories, worker death stats and embassy coverage into a 0–100 score.'}</div>
            </div>
            <div className="lp-feature-card fade-up">
              <div className="lp-feature-icon" style={{ background: '#EAF3DE' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#27500A" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
              </div>
              <div className="lp-feature-tag" style={{ background: '#EAF3DE', color: '#27500A' }}>{lang === 'ne' ? 'जानुअघि' : 'Before you leave'}</div>
              <div className="lp-feature-title">{lang === 'ne' ? 'तलब वास्तविकता जाँच' : 'Wage reality check'}</div>
              <div className="lp-feature-desc">{lang === 'ne' ? 'दलालले प्रतिज्ञा गरेको र ILO मध्यक तलब तुलना गर्छ। अन्तर दृश्यात्मक रूपमा देखाउँछ।' : 'Compares what your broker promised against ILO median wages for your exact job and destination.'}</div>
            </div>
            <div className="lp-feature-card fade-up">
              <div className="lp-feature-icon" style={{ background: '#E1F5EE' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F6E56" strokeWidth="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
              </div>
              <div className="lp-feature-tag" style={{ background: '#E1F5EE', color: '#0F6E56' }}>{lang === 'ne' ? 'विदेशमा हुँदा' : 'While abroad'}</div>
              <div className="lp-feature-title">{lang === 'ne' ? 'सस्तो रेमिट्यान्स मार्ग' : 'Cheapest remittance route'}</div>
              <div className="lp-feature-desc">{lang === 'ne' ? 'तपाईंको कोरिडोरको लागि सबैभन्दा सस्तो कानुनी प्रदायक फेला पार्छ। प्रत्येक बचत गरेको रुपैयाँ तपाईंको परिवारले पाउँछ।' : 'Finds the lowest-cost legal providers for your corridor using World Bank data.'}</div>
            </div>
            <div className="lp-feature-card lp-feature-wide fade-up">
              <div className="lp-feature-icon" style={{ background: '#E6F1FB', width: 52, height: 52 }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#185FA5" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
              </div>
              <div>
                <div className="lp-feature-tag" style={{ background: '#E6F1FB', color: '#185FA5', marginBottom: 8 }}>{lang === 'ne' ? 'घर फर्किंदा' : 'Coming home'}</div>
                <div className="lp-feature-title">{lang === 'ne' ? 'फर्कनेहरूको लागि सीप पुल' : 'Skill bridge for returnees'}</div>
                <div className="lp-feature-desc">{lang === 'ne' ? 'तपाईंको विदेशी कार्य अनुभवलाई Nepal NOC कोडहरूमा म्याप गर्छ, डिजिटल CV बनाउँछ, र तपाईंलाई स्वदेशी रोजगारी अवसरहरूसँग मेल खोज्छ।' : 'Maps your foreign work experience to Nepal NOC codes, generates a digital CV, and matches you with domestic opportunities.'}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── MAP ── */}
      <div className="lp-map-section" id="data">
        <div className="lp-map-inner">
          <div className="lp-section-label fade-up" style={{ textAlign: 'center' }}>{lang === 'ne' ? 'विश्वव्यापी पहुँच' : 'Global reach'}</div>
          <div className="lp-section-title fade-up" style={{ textAlign: 'center', marginBottom: 12 }}>{lang === 'ne' ? 'नेपाली आप्रवासीहरू ' : 'Nepali migrants go '}<strong>{lang === 'ne' ? 'जतासुकै जान्छन्।' : 'everywhere.'}</strong></div>
          <p className="lp-map-sub">{lang === 'ne' ? 'Pardesi ले उनीहरूलाई प्रमाणित डेटासँग जोड्दछ — जहाँसुकै गए पनि।' : 'Pardesi connects them with verified data — wherever they go.'}</p>
          <div className="lp-map-wrapper">
            <WorldMapDashboard />
          </div>
        </div>
      </div>

      {/* ── DATA SOURCES ── */}
      <div className="lp-sources-section">
        <div className="lp-sources-inner">
          <div className="lp-section-label fade-up">{lang === 'ne' ? 'हाम्रो डेटा स्रोत' : 'Our data sources'}</div>
          <div className="lp-section-title fade-up" style={{ marginBottom: 0 }}><strong>{lang === 'ne' ? 'सार्वजनिक डेटा' : 'Public data'}</strong>{lang === 'ne' ? 'मा निर्मित। अनुमान छैन।' : '. No guesswork.'}</div>
          <div className="lp-sources-grid">
            <div className="lp-source-cell fade-up">
              <div className="lp-source-dot" style={{ background: '#185FA5' }} />
              <div className="lp-source-name">Nepal DoFE</div>
              <div className="lp-source-full">{lang === 'ne' ? 'वैदेशिक रोजगार विभाग एजेन्सी रजिस्ट्री र निलम्बन रेकर्ड' : 'Department of Foreign Employment agency registry and suspension records'}</div>
              <div className="lp-source-count" style={{ color: '#185FA5' }}>{agencyStats.total.toLocaleString()} {lang === 'ne' ? 'एजेन्सी' : 'agencies'}</div>
            </div>
            <div className="lp-source-cell fade-up">
              <div className="lp-source-dot" style={{ background: '#5A9E3E' }} />
              <div className="lp-source-name">ILO Wages</div>
              <div className="lp-source-full">{lang === 'ne' ? 'अन्तर्राष्ट्रिय श्रम संगठनको काम र देश अनुसार मध्यक तलब डेटासेट' : 'International Labour Organization median wage dataset by job type and country'}</div>
              <div className="lp-source-count" style={{ color: '#5A9E3E' }}>{lang === 'ne' ? '८ जागिर' : '8 job types'}</div>
            </div>
            <div className="lp-source-cell fade-up">
              <div className="lp-source-dot" style={{ background: '#D4534A' }} />
              <div className="lp-source-name">{lang === 'ne' ? 'मृत्यु तथ्याङ्क' : 'Death Records'}</div>
              <div className="lp-source-full">{lang === 'ne' ? 'गन्तव्य र कारण अनुसार नेपाली कामदार मृत्यु डेटा (२०२१/२२)' : 'Nepali worker deaths by destination & cause (2021/22)'}</div>
              <div className="lp-source-count" style={{ color: '#D4534A' }}>{totalDeaths.toLocaleString()} {lang === 'ne' ? 'मृत्यु' : 'deaths'}</div>
            </div>
            <div className="lp-source-cell fade-up">
              <div className="lp-source-dot" style={{ background: '#D4A04A' }} />
              <div className="lp-source-name">World Bank</div>
              <div className="lp-source-full">{lang === 'ne' ? 'विश्वव्यापी रेमिट्यान्स मूल्यहरू — शुल्क, विनिमय दर, प्रदायक क्रमाङ्कन' : 'Remittance Prices Worldwide — fees, exchange rates, provider rankings'}</div>
              <div className="lp-source-count" style={{ color: '#D4A04A' }}>{remittanceCosts.length} {lang === 'ne' ? 'कोरिडोर' : 'corridors'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── CTA ── */}
      <div className="lp-cta-section">
        <div className="lp-section-label fade-up">{lang === 'ne' ? 'तयार हुनुहुन्छ?' : 'Ready?'}</div>
        <h2 className="lp-section-title fade-up" style={{ marginBottom: 0, maxWidth: 600 }}>{lang === 'ne' ? 'तपाईंको दलालले आफ्नो अनुसन्धान गरिसकेको छ। ' : 'Your broker has already done his research. '}<strong>{lang === 'ne' ? 'अब तपाईं गर्नुहोस्।' : 'Now do yours.'}</strong></h2>
        <p className="fade-up">{lang === 'ne' ? 'नि:शुल्क, लगइन छैन, ६० सेकेन्ड लाग्छ। हामी तपाईंको एजेन्सी, गन्तव्य र प्रतिज्ञा गरिएको तलब जाँच गर्छौं — र सत्य बताउँछौं।' : 'Free, no login, takes 60 seconds. We check your agency, your destination, and your promised wage — and tell you the truth.'}</p>
        <div className="lp-cta-actions fade-up">
          <Link to="/check" className="lp-btn-primary" style={{ fontSize: 16, padding: '16px 32px' }}>
            {lang === 'ne' ? 'अहिले जाँच गर्नुहोस्' : 'Check your plan now'}
            <span className="lp-btn-np">· {lang === 'ne' ? 'जाँच गर्नुस्' : 'free'}</span>
          </Link>
        </div>
        <div className="fade-up" style={{ fontSize: 12, color: '#9C9A92', marginTop: -8 }}>
          {lang === 'ne' ? 'Nepal DoFE · ILO · ACLED · World Bank बाट डेटा · खाता आवश्यक छैन' : 'Data from Nepal DoFE · ILO · ACLED · World Bank · No account needed'}
        </div>
      </div>

      {/* ── FOOTER ── */}
      <footer className="lp-footer">
        <div className="lp-footer-brand">
          <div className="lp-footer-logo">
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
              <path d="M2 15 Q6 5 10 10 Q14 15 18 5" stroke="#D4A04A" strokeWidth="2.5" strokeLinecap="round"/>
            </svg>
          </div>
          Pardesi · DataForGood Nepal 2026
        </div>
        <div className="lp-footer-links">
          <a href="#">DoFE Registry</a>
          <a href="#">ILO Data</a>
          <a href="#">ACLED</a>
          <a href="#">{lang === 'ne' ? 'बारे' : 'About'}</a>
          <a href="#">{lang === 'ne' ? 'हेल्पलाइन: ११००' : 'Helpline: 1100'}</a>
        </div>
        <div className="lp-footer-note">{lang === 'ne' ? 'सबै डेटा सार्वजनिक स्रोतहरूबाट। कुनै व्यक्तिगत डेटा सङ्कलन गरिएको छैन।' : 'All data from public sources. No personal data collected.'}</div>
      </footer>
    </div>
  )
}

export default LandingPage
