import { useState } from 'react'
import AppHeader from './AppHeader'
import { useLanguage } from './i18n/LanguageContext'
import './CheckPage.css'

type Step = 0 | 1 | 2 | 3 | 4

interface DestOption {
  name: string
  flag: string
  score: number
  safe: boolean
}

const destinations: DestOption[] = [
  { name: 'Qatar',        flag: 'QA', score: 74, safe: true  },
  { name: 'UAE',          flag: 'AE', score: 68, safe: true  },
  { name: 'Malaysia',     flag: 'MY', score: 61, safe: true  },
  { name: 'Saudi Arabia', flag: 'SA', score: 55, safe: false },
  { name: 'Kuwait',       flag: 'KW', score: 52, safe: false },
  { name: 'Iran',         flag: 'IR', score: 22, safe: false },
]

const jobs = ['Construction', 'Driver', 'Electrician', 'Plumber', 'Security', 'Factory', 'Cook/Kitchen', 'Cleaner']

const iloWages: Record<string, number> = {
  'Construction+Qatar': 38500, 'Construction+UAE': 35200, 'Construction+Malaysia': 29800,
  'Construction+Saudi Arabia': 32000, 'Construction+Kuwait': 30500, 'Construction+Iran': 28000,
  'Driver+Qatar': 34000, 'Driver+UAE': 31000,
  'Electrician+Qatar': 42000, 'Electrician+UAE': 38000,
}

const mockAgencies: Record<string, { status: 'suspended' | 'flagged' | 'verified'; msgEn: string; msgNp: string }> = {
  'global manpower':     { status: 'suspended', msgEn: '⚠ Listed in DoFE suspension list (Feb 2025)', msgNp: '⚠ DoFE निलम्बन सूचीमा (फेब्रुअरी २०२५)' },
  'himalaya manpower':   { status: 'flagged',   msgEn: '⚠ Pending complaint — under review',         msgNp: '⚠ उजुरी विचाराधीन — समीक्षामा' },
  'star overseas':       { status: 'verified',  msgEn: '✓ Verified — no complaints on record',        msgNp: '✓ प्रमाणित — कुनै उजुरी छैन' },
  'nepal consultancy':   { status: 'verified',  msgEn: '✓ Verified — fully registered with DoFE',     msgNp: '✓ प्रमाणित — DoFE मा दर्ता' },
  'prime placement':     { status: 'suspended', msgEn: '⚠ Suspended — fee violation (2024)',          msgNp: '⚠ निलम्बित — शुल्क उल्लङ्घन (२०२४)' },
  'everest manpower':    { status: 'flagged',   msgEn: '⚠ Flagged — overcharging reported',           msgNp: '⚠ फ्ल्याग गरिएको — बढी शुल्क लिएको' },
}

const stepLabels = ['Agency', 'Destination', 'Job', 'Wage', 'Review']
const stepLabelsNp = ['एजेन्सी', 'गन्तव्य', 'काम', 'तलब', 'समीक्षा']
const stepPcts = [10, 30, 52, 72, 92]

export default function CheckPage() {
  const { lang } = useLanguage()

  const [step, setStep] = useState<Step>(0)
  const [agency, setAgency] = useState('')
  const [dest, setDest] = useState('')
  const [destSafe, setDestSafe] = useState(true)
  const [job, setJob] = useState('')
  const [wage, setWage] = useState('')
  const [checking, setChecking] = useState(false)
  const [showResults, setShowResults] = useState(false)

  const labels = lang === 'ne' ? stepLabelsNp : stepLabels

  const agencyTouched = agency.length > 0
  const agencyMatch = mockAgencies[agency.toLowerCase().trim()] || null
  const destObj = destinations.find(d => d.name === dest)
  const ilo = job && dest ? (iloWages[`${job}+${dest}`] || 30000) : 30000
  const wageNum = parseInt(wage) || 0
  const gap = wageNum ? Math.round(((wageNum - ilo) / ilo) * 100) : 0

  const agencyScore = !agencyMatch ? 30 : agencyMatch.status === 'verified' ? 100 : agencyMatch.status === 'flagged' ? 50 : 0
  const destScore = destSafe ? (destObj?.score || 50) : 100 - (destObj?.score || 50)
  const wageScore = gap > 30 ? 30 : gap < -10 ? 50 : 100
  const overallScore = Math.round(agencyScore * 0.4 + destScore * 0.3 + wageScore * 0.3)

  const verdict = overallScore >= 70 ? 'safe' : overallScore >= 40 ? 'warn' : 'risk'

  const goNext = () => setStep(s => Math.min(4, s + 1) as Step)
  const goBack = () => setStep(s => Math.max(0, s - 1) as Step)

  const handleCheck = () => {
    setChecking(true)
    setTimeout(() => {
      setChecking(false)
      setShowResults(true)
    }, 2000)
  }

  const resetCheck = () => {
    setStep(0 as Step)
    setAgency('')
    setDest('')
    setDestSafe(true)
    setJob('')
    setWage('')
    setShowResults(false)
  }

  const canContinue = () => {
    switch (step) {
      case 0: return agency.trim().length > 0
      case 1: return !!dest
      case 2: return !!job
      case 3: return !!wage
      default: return true
    }
  }

  return (
    <div className="check-page">
      <AppHeader current="check" />
      <main className="check-main">
        <div className="check-inner">
          <div className="cp-progress">
            <div className="cp-progress-labels">
              {labels.map((l, i) => (
                <span key={i} className={`cp-plabel${i < step || showResults ? ' done' : ''}${i === step && !showResults ? ' active' : ''}`}>{l}</span>
              ))}
            </div>
            <div className="cp-progress-track">
              <div className="cp-progress-fill" style={{ width: showResults ? '100%' : `${stepPcts[step]}%` }} />
            </div>
          </div>

          <div className="cp-card" key={showResults ? 'results' : step}>
            {!showResults && (<>
              {/* Step 0: Agency */}
              {step === 0 && (
                <>
                  <div>
                    <div className="cp-eyebrow">{lang === 'ne' ? 'चरण १' : 'Step 1'}</div>
                    <div className="cp-question">{lang === 'ne' ? 'कसले पठाउँदैछ?' : 'Who is sending you abroad?'}</div>
                  </div>
                  <div className="cp-field-group">
                    <input
                      className={`cp-input${agencyMatch ? (agencyMatch.status === 'verified' ? ' good' : ' warn') : ''}${agencyTouched && !agencyMatch ? ' neutral' : ''}`}
                      type="text"
                      placeholder={lang === 'ne' ? 'जस्तै: ग्लोबल म्यानपावर' : 'e.g. Global Manpower'}
                      value={agency}
                      onChange={e => setAgency(e.target.value)}
                      autoFocus
                    />
                    <div className={`cp-hint${agencyMatch ? (agencyMatch.status === 'verified' ? ' good' : ' warn') : ''}`}>
                      {!agencyTouched && (lang === 'ne' ? 'माथिको नाम टाइप गरेर हेर्नुहोस्: global manpower, himalaya manpower, star overseas' : 'Try typing: global manpower, himalaya manpower, star overseas')}
                      {agencyMatch && (lang === 'ne' ? agencyMatch.msgNp : agencyMatch.msgEn)}
                      {agencyTouched && !agencyMatch && (lang === 'ne' ? 'हाम्रो डाटाबेसमा यो एजेन्सी भेटिएन।' : 'No record found for this agency in our database.')}
                    </div>
                  </div>
                  <p className="cp-footnote">{lang === 'ne' ? 'नक्कली डेटा — प्रदर्शन उद्देश्यका लागि' : 'Mock data — for demonstration purposes'}</p>
                </>
              )}

              {/* Step 1: Destination */}
              {step === 1 && (
                <>
                  <div>
                    <div className="cp-eyebrow">{lang === 'ne' ? 'चरण २' : 'Step 2'}</div>
                    <div className="cp-question">{lang === 'ne' ? 'कहाँ जाँदै हुनुहुन्छ?' : 'Where are you going?'}</div>
                  </div>
                  <div className="cp-dest-grid">
                    {destinations.map(d => (
                      <div
                        key={d.name}
                        className={`cp-dest-opt${dest === d.name ? ' selected' : ''}${!d.safe ? ' risky' : ''}`}
                        onClick={() => { setDest(d.name); setDestSafe(d.safe) }}
                      >
                        <span className="cp-dest-flag">{d.flag}</span>
                        <span className="cp-dest-name">{d.name}</span>
                        <span className={`cp-dest-score ${d.safe ? 'safe' : 'risky'}`}>{d.score}/100</span>
                      </div>
                    ))}
                  </div>
                  <div className={`cp-hint${dest ? (destSafe ? ' good' : ' warn') : ''}`}>
                    {!dest && (lang === 'ne' ? 'गन्तव्य देश चयन गर्नुहोस्।' : 'Select your destination country.')}
                    {dest && !destSafe && (lang === 'ne' ? `⚠ ${destObj?.name} सँग द्विपक्षीय सम्झौता छैन र बैंकिङ प्रतिबन्धले रेमिट्यान्स रोक्छ।` : `⚠ ${destObj?.name} has no bilateral agreement and banking sanctions block remittance.`)}
                    {dest && destSafe && (lang === 'ne' ? `✓ ${destObj?.name} सँग नेपालसँग द्विपक्षीय श्रम सम्झौता छ।` : `✓ ${destObj?.name} has a bilateral labor agreement with Nepal.`)}
                  </div>
                </>
              )}

              {/* Step 2: Job */}
              {step === 2 && (
                <>
                  <div>
                    <div className="cp-eyebrow">{lang === 'ne' ? 'चरण ३' : 'Step 3'}</div>
                    <div className="cp-question">{lang === 'ne' ? 'के काम गर्नुहुन्छ?' : 'What will you be doing?'}</div>
                  </div>
                  <div className="cp-job-grid">
                    {jobs.map(j => (
                      <div
                        key={j}
                        className={`cp-job-opt${job === j ? ' selected' : ''}`}
                        onClick={() => setJob(j)}
                      >
                        {j}
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* Step 3: Wage */}
              {step === 3 && (
                <>
                  <div>
                    <div className="cp-eyebrow">{lang === 'ne' ? 'चरण ४' : 'Step 4'}</div>
                    <div className="cp-question">{lang === 'ne' ? 'दलालले कति तलब भन्यो?' : 'What did the broker promise?'}</div>
                  </div>
                  <div className="cp-field-group">
                    <div className={`cp-wage-wrap${wageNum && gap > 30 ? ' warn' : ''}${wageNum && gap <= 30 ? ' good' : ''}`}>
                      <span className="cp-wage-prefix">रु</span>
                      <input
                        className="cp-wage-input"
                        type="number"
                        placeholder={lang === 'ne' ? '४५,०००' : '45,000'}
                        value={wage}
                        onChange={e => setWage(e.target.value)}
                      />
                    </div>
                    <div className={`cp-hint${!wage ? '' : gap > 30 ? ' warn' : ' good'}`}>
                      {!wage && (lang === 'ne' ? 'मासिक रकम लेख्नुहोस्।' : 'Enter the monthly amount from your contract.')}
                      {wage && gap > 30 && (lang === 'ne' ? `⚠ ILO मध्यक भन्दा ${gap}% माथि — यो तलब बढी देखिन्छ।` : `⚠ ${gap}% above ILO median — this wage may be inflated.`)}
                      {wage && gap <= 30 && gap >= -10 && (lang === 'ne' ? '✓ ILO डेटा अनुसार सामान्य दायरा भित्र।' : '✓ Within normal range of ILO median wages.')}
                      {wage && gap < -10 && (lang === 'ne' ? `⚠ ILO मध्यक भन्दा ${Math.abs(gap)}% कम — कम भुक्तानी हुन सक्छ।` : `⚠ ${Math.abs(gap)}% below ILO median — you may be underpaid.`)}
                    </div>
                  </div>
                  {wageNum > 0 && (
                    <div className="cp-ilo-bar">
                      <div className="cp-ilo-row">
                        <div className="cp-ilo-meta">
                          <span>{lang === 'ne' ? 'तपाईंलाई प्रतिज्ञा गरियो' : 'You were promised'}</span>
                          <span className={gap > 30 ? 'red' : 'green'}>रु {wageNum.toLocaleString()}</span>
                        </div>
                        <div className="cp-bar-track"><div className="cp-bar-fill" style={{ width: `${Math.min(100, (wageNum / 55000) * 100)}%`, background: gap > 30 ? 'var(--cp-red)' : 'var(--cp-green)' }} /></div>
                      </div>
                      <div className="cp-ilo-row">
                        <div className="cp-ilo-meta">
                          <span>{lang === 'ne' ? 'ILO मध्यक (तपाईंको काम, गन्तव्य)' : `ILO median (${job}, ${dest})`}</span>
                          <span className="green">रु {ilo.toLocaleString()}</span>
                        </div>
                        <div className="cp-bar-track"><div className="cp-bar-fill" style={{ width: `${Math.min(100, (ilo / 55000) * 100)}%`, background: 'var(--cp-green)' }} /></div>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Step 4: Review */}
              {step === 4 && (
                <>
                  <div>
                    <div className="cp-eyebrow">{lang === 'ne' ? 'जाँच गर्न तयार' : 'Ready to check'}</div>
                    <div className="cp-question">{lang === 'ne' ? 'यो सही छ?' : 'Does this look right?'}</div>
                  </div>
                  <div className="cp-summary">
                    <div className="cp-summary-row">
                      <span>{lang === 'ne' ? 'एजेन्सी' : 'Agency'}</span>
                      <span>{agency} <span className={`cp-pill ${!agencyMatch ? 'warn' : agencyMatch.status === 'verified' ? 'good' : 'bad'}`}>{!agencyMatch ? (lang === 'ne' ? 'अज्ञात' : 'Unknown') : agencyMatch.status === 'verified' ? (lang === 'ne' ? 'प्रमाणित' : 'Verified') : agencyMatch.status === 'suspended' ? (lang === 'ne' ? 'निलम्बित' : 'Suspended') : (lang === 'ne' ? 'फ्ल्याग गरिएको' : 'Flagged')}</span></span>
                    </div>
                    <div className="cp-summary-row">
                      <span>{lang === 'ne' ? 'गन्तव्य' : 'Destination'}</span>
                      <span>{destObj?.flag} {dest} <span className={`cp-pill ${destSafe ? 'good' : 'bad'}`}>{destSafe ? (lang === 'ne' ? 'सुरक्षित कोरिडोर' : 'Safe corridor') : (lang === 'ne' ? 'उच्च जोखिम' : 'High risk')}</span></span>
                    </div>
                    <div className="cp-summary-row">
                      <span>{lang === 'ne' ? 'काम' : 'Job'}</span>
                      <span>{job}</span>
                    </div>
                    <div className="cp-summary-row">
                      <span>{lang === 'ne' ? 'प्रतिज्ञा गरिएको तलब' : 'Promised wage'}</span>
                      <span>रु {wageNum.toLocaleString()}/mo <span className={`cp-pill ${gap > 30 ? 'bad' : gap < -10 ? 'warn' : 'good'}`}>{gap > 30 ? `+${gap}%` : gap < -10 ? `${gap}%` : (lang === 'ne' ? 'सामान्य' : 'Normal')}</span></span>
                    </div>
                  </div>
                  <button className="cp-run-btn" onClick={handleCheck} disabled={checking}>
                    {checking ? (lang === 'ne' ? 'जाँच हुँदै…' : 'Checking…') : (lang === 'ne' ? 'सुरक्षा जाँच गर्नुहोस्' : 'Run Safety Check')}
                  </button>
                  <p className="cp-footnote">{lang === 'ne' ? 'खाता आवश्यक छैन · नि:शुल्क · DoFE, ILO, ACLED, World Bank बाट डेटा' : 'No account needed · Free · Data from DoFE, ILO, ACLED, World Bank'}</p>
                </>
              )}

              {/* Navigation */}
              <div className="cp-nav">
                {step > 0 && <button className="cp-btn-back" onClick={goBack}>←</button>}
                {step < 4 && (
                  <button className="cp-btn-next" onClick={goNext} disabled={!canContinue()}>
                    {step === 3 ? (lang === 'ne' ? 'समीक्षा →' : 'Review →') : (lang === 'ne' ? 'जारी राख्नुहोस् →' : 'Continue →')}
                  </button>
                )}
              </div>
            </>)}

            {showResults && (
              <div className="cp-results">
                <div className={`cp-verdict ${verdict}`}>
                  <div className="cp-verdict-score">
                    <svg viewBox="0 0 36 36" className="cp-score-ring">
                      <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="var(--border)" strokeWidth="3" />
                      <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke={verdict === 'safe' ? 'var(--green)' : verdict === 'warn' ? 'var(--accent)' : 'var(--red)'} strokeWidth="3" strokeDasharray={`${overallScore}, 100`} />
                    </svg>
                    <span className="cp-score-num">{overallScore}</span>
                  </div>
                  <div className="cp-verdict-label">
                    {verdict === 'safe' ? (lang === 'ne' ? 'सुरक्षित' : 'Safe') : verdict === 'warn' ? (lang === 'ne' ? 'सावधान' : 'Caution') : (lang === 'ne' ? 'उच्च जोखिम' : 'High Risk')}
                  </div>
                  <div className="cp-verdict-sub">
                    {verdict === 'safe' ? (lang === 'ne' ? 'यो योजना जानु सुरक्षित देखिन्छ।' : 'This plan appears safe to proceed.') : verdict === 'warn' ? (lang === 'ne' ? 'केही रातो झण्डाहरू छन् — जाँच गर्नुहोस्।' : 'Some red flags — verify before going.') : (lang === 'ne' ? 'धेरै जोखिम कारकहरू — नजानुहोस्।' : 'Multiple risk factors — do not proceed.')}
                  </div>
                </div>

                <div className="cp-result-cards">
                  <div className={`cp-result-card ${!agencyMatch ? 'warn' : agencyMatch.status === 'verified' ? 'safe' : 'risk'}`}>
                    <div className="cp-result-header">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                      <span>{lang === 'ne' ? 'एजेन्सी जाँच' : 'Agency Check'}</span>
                      <span className={`cp-result-badge ${!agencyMatch ? 'warn' : agencyMatch.status === 'verified' ? 'safe' : 'risk'}`}>
                        {!agencyMatch ? (lang === 'ne' ? 'फेला परेन' : 'Not Found') : agencyMatch.status === 'verified' ? (lang === 'ne' ? 'प्रमाणित' : 'Verified') : agencyMatch.status === 'suspended' ? (lang === 'ne' ? 'निलम्बित' : 'Suspended') : (lang === 'ne' ? 'फ्ल्याग गरिएको' : 'Flagged')}
                      </span>
                    </div>
                    <div className="cp-result-body">{agencyMatch ? (lang === 'ne' ? agencyMatch.msgNp : agencyMatch.msgEn) : (lang === 'ne' ? 'यो एजेन्सी DoFE डाटाबेसमा फेला परेन।' : 'This agency was not found in the DoFE database.')}</div>
                  </div>

                  <div className={`cp-result-card ${destSafe ? 'safe' : 'risk'}`}>
                    <div className="cp-result-header">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                      <span>{lang === 'ne' ? 'गन्तव्य सुरक्षा' : 'Destination Safety'}</span>
                      <span className={`cp-result-badge ${destSafe ? 'safe' : 'risk'}`}>{destSafe ? (lang === 'ne' ? 'सुरक्षित' : 'Safe') : (lang === 'ne' ? 'जोखिमपूर्ण' : 'Risky')}</span>
                    </div>
                    <div className="cp-result-body">
                      {destSafe
                        ? (lang === 'ne' ? `${destObj?.name} सँग द्विपक्षीय श्रम सम्झौता र स्थिर बैंकिङ प्रणाली छ। सुरक्षा स्कोर: ${destObj?.score}/100` : `${destObj?.name} has a bilateral labor agreement and stable banking. Safety score: ${destObj?.score}/100`)
                        : (lang === 'ne' ? `${destObj?.name} कमजोर श्रम संरक्षण र बैंकिङ प्रतिबन्ध छ। सुरक्षा स्कोर: ${destObj?.score}/100` : `${destObj?.name} has weak labor protections and banking sanctions. Safety score: ${destObj?.score}/100`)}
                    </div>
                  </div>

                  <div className={`cp-result-card ${gap > 30 ? 'risk' : gap < -10 ? 'warn' : 'safe'}`}>
                    <div className="cp-result-header">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                      <span>{lang === 'ne' ? 'तलब जाँच' : 'Wage Check'}</span>
                      <span className={`cp-result-badge ${gap > 30 ? 'risk' : gap < -10 ? 'warn' : 'safe'}`}>{gap > 30 ? (lang === 'ne' ? 'बढी' : 'Inflated') : gap < -10 ? (lang === 'ne' ? 'कम' : 'Low') : (lang === 'ne' ? 'सामान्य' : 'Normal')}</span>
                    </div>
                    <div className="cp-result-body">
                      {lang === 'ne'
                        ? `प्रतिज्ञा: रु ${wageNum.toLocaleString()}/mo · ILO मध्यक: रु ${ilo.toLocaleString()}/mo · ${gap > 0 ? '+' : ''}${gap}%`
                        : `Promised: रु ${wageNum.toLocaleString()}/mo · ILO median: रु ${ilo.toLocaleString()}/mo · ${gap > 0 ? '+' : ''}${gap}%`}
                    </div>
                    <div className="cp-result-bar">
                      <div className="cp-result-bar-item">
                        <span className="cp-bar-label">{lang === 'ne' ? 'प्रतिज्ञा गरिएको' : 'Promised'}</span>
                        <div className="cp-bar-track-sm"><div className="cp-bar-fill-sm" style={{ width: `${Math.min(100, (wageNum / 55000) * 100)}%`, background: gap > 30 ? 'var(--red)' : 'var(--green)' }} /></div>
                      </div>
                      <div className="cp-result-bar-item">
                        <span className="cp-bar-label">ILO</span>
                        <div className="cp-bar-track-sm"><div className="cp-bar-fill-sm" style={{ width: `${Math.min(100, (ilo / 55000) * 100)}%`, background: 'var(--green)' }} /></div>
                      </div>
                    </div>
                  </div>
                </div>

                <button className="cp-run-btn" onClick={resetCheck} style={{ marginTop: 4 }}>
                  {lang === 'ne' ? 'अर्को योजना जाँच गर्नुहोस्' : 'Check Another Plan'}
                </button>
                <p className="cp-footnote">{lang === 'ne' ? 'खाता आवश्यक छैन · नि:शुल्क · DoFE, ILO, ACLED, World Bank बाट डेटा' : 'No account needed · Free · Data from DoFE, ILO, ACLED, World Bank'}</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
