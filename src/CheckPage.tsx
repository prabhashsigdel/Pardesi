import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppHeader from './AppHeader'
import { useLanguage } from './i18n/LanguageContext'
import { checkWage, wageBenchmarks, type WageCheck } from './data/wages'
import { getAllDestinations, findDestination, getDeathsByCountry, getCountryMetrics, realityCheck, type AgencyEntry, type RealityCheckResult } from './data/loadData'
import AgencyHistory from './AgencyHistory'
import { TIER_TEXT, findAgency, statusText, suggestAgencies } from './data/agencies'
import './CheckPage.css'

type Step = 0 | 1 | 2 | 3 | 4

const jobs = ['Construction', 'Driver', 'Electrician', 'Plumber', 'Security', 'Factory', 'Cook/Kitchen', 'Cleaner']

function getVerdict(entry: AgencyEntry | null): { status: 'good' | 'warn' | 'bad'; msgEn: string; msgNp: string } {
  if (!entry) {
    return { status: 'bad', msgEn: "Not in DoFE's register", msgNp: 'DoFE को दर्तामा छैन' }
  }
  const status = !entry.can_recruit || entry.tier === 'high' ? 'bad' : entry.tier === 'none' ? 'good' : 'warn'
  const tierEn = entry.tier === 'none' ? '' : ` · ${TIER_TEXT[entry.tier].en}`
  const tierNp = entry.tier === 'none' ? '' : ` · ${TIER_TEXT[entry.tier].ne}`
  return { status, msgEn: statusText(entry, 'en') + tierEn, msgNp: statusText(entry, 'ne') + tierNp }
}

function lookupAgency(query: string): { status: 'good' | 'warn' | 'bad'; msgEn: string; msgNp: string; entry: AgencyEntry | null } | null {
  const key = query.toLowerCase().trim()
  if (!key) return null
  // Try exact match first
  const entry = findAgency(key)
  if (entry) {
    const v = getVerdict(entry)
    return { ...v, entry }
  }
  // Fall back to first suggestion when typing partial names
  const suggestions = suggestAgencies(key, 1)
  if (suggestions.length > 0) {
    const v = getVerdict(suggestions[0])
    return { ...v, entry: suggestions[0] }
  }
  return null
}

const destinations = getAllDestinations()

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
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [showCustomDest, setShowCustomDest] = useState(false)
  const [customDestInput, setCustomDestInput] = useState('')

  const labels = lang === 'ne' ? stepLabelsNp : stepLabels

  const agencyTouched = agency.length > 0
  const agencyMatch = lookupAgency(agency)
  const suggestions = agencyTouched && showSuggestions && step === 0 ? suggestAgencies(agency) : []
  const destObj = dest ? findDestination(dest) : undefined
  const wageNum = parseInt(wage) || 0
  const wc = checkWage(dest, job, wageNum)
  const wageTone = wageNum ? wc.tone : 'safe'
  const benchMax = Math.max(wageNum, wc.minimum?.npr ?? 0, wc.average?.npr ?? 0, 1)
  const barPct = (v: number) => `${Math.min(100, (v / benchMax) * 100)}%`

  const agencyScore = !agencyMatch ? 30 : agencyMatch.status === 'good' ? 100 : 50
  const destScore = destSafe ? (destObj?.score || 50) : 100 - (destObj?.score || 50)
  const wageScore = wc.status === 'ok' ? 100 : wc.status === 'no_data' ? 50 : 20
  // Use the combined reality check from loadData (ported from what.py)
  const checkResult: RealityCheckResult | null = dest && wageNum ? realityCheck(agency || null, findAgency, dest, wc) : null
  const overallScore = checkResult ? checkResult.overallScore : Math.round(agencyScore * 0.4 + destScore * 0.3 + wageScore * 0.3)
  const verdict = checkResult ? checkResult.verdict === 'critical' ? 'risk' : checkResult.verdict : overallScore >= 70 ? 'safe' : overallScore >= 40 ? 'warn' : 'risk'

  const alternatives = dest
    ? destinations
        .filter(d => d.name !== dest && d.score > (destObj?.score || 0))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
    : []

  const deathsByCause = dest ? getDeathsByCountry(dest) : []
  const allCountryMetrics = getCountryMetrics()
  const destMetrics = dest ? allCountryMetrics.find(m => m.name === (destObj?.name ?? dest)) : null
  const chartColors = ['#EF5350','#FF7043','#42A5F5','#FFA726','#AB47BC','#66BB6A','#78909C','#90A4AE']

  const goNext = () => {
    if (step === 1 && showCustomDest && customDestInput.trim()) {
      setDest(customDestInput.trim())
      setDestSafe(false)
      setShowCustomDest(false)
      setCustomDestInput('')
    }
    setStep(s => Math.min(4, s + 1) as Step)
  }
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
    setShowCustomDest(false)
    setCustomDestInput('')
  }

  const canContinue = () => {
    switch (step) {
      case 0: return !agency || !!agencyMatch
      case 1: return !!dest || (showCustomDest && customDestInput.trim().length > 0)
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
                    <div className="cp-autocomplete">
                      <input
                        className={`cp-input${agencyMatch ? (agencyMatch.status === 'good' ? ' good' : ' warn') : ''}${agencyTouched && !agencyMatch ? ' neutral' : ''}`}
                        type="text"
                        placeholder={lang === 'ne' ? 'जस्तै: ग्लोबल म्यानपावर (वैकल्पिक)' : 'e.g. Global Manpower (optional)'}
                        value={agency}
                        onChange={e => { setAgency(e.target.value); setShowSuggestions(true) }}
                        onFocus={() => setShowSuggestions(true)}
                        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                        autoFocus
                        autoComplete="off"
                      />
                      {suggestions.length > 0 && (
                        <div className="cp-suggestions">
                          {suggestions.map((a, idx) => (
                            <div key={idx} className="cp-suggestion-item" onMouseDown={() => { setAgency(a.name); setShowSuggestions(false) }}>
                              <div className="cp-sug-left">
                                <span className="cp-sug-name">{a.name}</span>
                                <span className="cp-sug-status">{a.permit_no || (lang === 'ne' ? 'दर्तामा छैन' : 'Not in register')}</span>
                              </div>
                              <span className={`cp-sug-meta${!a.can_recruit || a.tier === 'high' ? ' bad' : a.tier === 'none' ? ' good' : ' warn'}`}>{a.can_recruit ? (a.tier === 'none' ? (lang === 'ne' ? 'सक्रिय' : 'Active') : TIER_TEXT[a.tier][lang === 'ne' ? 'ne' : 'en']) : (lang === 'ne' ? 'पठाउन पाउँदैन' : 'Cannot recruit')}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  <div className={`cp-hint${agencyMatch ? (agencyMatch.status === 'good' ? ' good' : ' warn') : agencyTouched && !agencyMatch ? ' warn' : ''}`}>
                    {!agencyTouched && (lang === 'ne' ? 'वैकल्पिक: एजेन्सीको नाम टाइप गर्नुहोस् वा छाड्नुहोस्।' : 'Optional: type an agency name or skip.')}
                    {agencyMatch && (lang === 'ne' ? agencyMatch.msgNp : agencyMatch.msgEn)}
                    {agencyTouched && !agencyMatch && (lang === 'ne' ? '✗ DoFE को दर्तामा फेला परेन। नाम वा इजाजत नम्बर जाँच्नुहोस्, वा छाड्नुहोस्।' : "✗ Not found in DoFE's register. Check the name or licence number, or skip.")}
                  </div>
                  </div>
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
                  <div className="cp-dest-score-label">{lang === 'ne' ? 'स्कोर ०–१०० (उच्च = सुरक्षित) · स्वीकृति, मृत्यु र फर्किनेका आधारमा' : 'Score 0–100 (higher = safer) · based on approvals, deaths & returnees'}</div>

                  {/* Custom country input */}
                  {!showCustomDest && !dest && (
                    <button className="cp-dest-other-btn" onClick={() => setShowCustomDest(true)}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/></svg>
                      {lang === 'ne' ? 'मेरो देश सूचीमा छैन' : 'My country is not listed'}
                    </button>
                  )}
                  {showCustomDest && (
                    <div className="cp-custom-dest-wrap">
                      <input
                        className="cp-input"
                        type="text"
                        placeholder={lang === 'ne' ? 'गन्तव्य देश टाइप गर्नुहोस्' : 'Type your destination country'}
                        value={customDestInput}
                        onChange={e => setCustomDestInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter' && customDestInput.trim().length > 0) goNext() }}
                        autoFocus
                        autoComplete="off"
                      />
                      <div className="cp-custom-dest-actions">
                        <span className="cp-custom-dest-note">
                          {lang === 'ne' ? 'हामीसँग यो देशको लागि डेटा छैन। सावधानी अपनाउनुहोस्।' : 'We have no data for this country. Proceed with caution.'}
                        </span>
                        <button className="cp-custom-dest-cancel" onClick={() => { setShowCustomDest(false); setCustomDestInput('') }}>
                          {lang === 'ne' ? 'रद्द गर्नुहोस्' : 'Cancel'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className={`cp-hint${dest ? (destSafe ? ' good' : ' warn') : ''}`}>
                    {!dest && (lang === 'ne' ? 'गन्तव्य देश चयन गर्नुहोस्।' : 'Select your destination country.')}
                    {dest && !destSafe && (<span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{verticalAlign:'middle',marginRight:4}}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>{lang === 'ne' ? `${dest} सँग द्विपक्षीय सम्झौता छैन र बैंकिङ प्रतिबन्धले रेमिट्यान्स रोक्छ।` : `${dest} has no bilateral agreement and banking sanctions block remittance.`}</span>)}
                    {dest && destSafe && (<span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{verticalAlign:'middle',marginRight:4}}><polyline points="20 6 9 17 4 12"/></svg>{lang === 'ne' ? `${destObj?.name} सँग नेपालसँग द्विपक्षीय श्रम सम्झौता छ।` : `${destObj?.name} has a bilateral labor agreement with Nepal.`}</span>)}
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
                    <div className={`cp-wage-wrap${wageNum ? (wageTone === 'safe' ? ' good' : ' warn') : ''}`}>
                      <span className="cp-wage-prefix">रु</span>
                      <input
                        className="cp-wage-input"
                        type="number"
                        placeholder={lang === 'ne' ? '४५,०००' : '45,000'}
                        value={wage}
                        onChange={e => setWage(e.target.value)}
                      />
                    </div>
                    <div className={`cp-hint${!wage ? '' : wageTone === 'safe' ? ' good' : ' warn'}`}>
                      {!wage && (lang === 'ne' ? 'मासिक रकम लेख्नुहोस्।' : 'Enter the monthly amount from your contract.')}
                      {wage && <WageHint lang={lang} wc={wc} />}
                    </div>
                  </div>
                  {wageNum > 0 && (
                    <div className="cp-ilo-bar">
                      <WageBar label={lang === 'ne' ? 'तपाईंलाई प्रतिज्ञा गरियो' : 'You were promised'} value={wageNum} pct={barPct(wageNum)} tone={wageTone} />
                      {wc.minimum && <WageBar label={lang === 'ne' ? `कानुनी न्यूनतम (${dest})` : `Legal minimum in ${dest}`} value={wc.minimum.npr} pct={barPct(wc.minimum.npr)} tone="warn" />}
                      {wc.average && <WageBar label={lang === 'ne' ? `ILO औसत, ${job} (${wc.average.year})` : `ILO average, ${job} (${wc.average.year})`} value={wc.average.npr} pct={barPct(wc.average.npr)} tone="safe" />}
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
                    <span>{agency || (lang === 'ne' ? '(उल्लेख नगरिएको)' : '(Not specified)')} {agency && <span className={`cp-pill ${!agencyMatch ? 'warn' : agencyMatch.status === 'good' ? 'good' : 'bad'}`}>{!agencyMatch ? (lang === 'ne' ? 'अज्ञात' : 'Unknown') : agencyMatch.status === 'good' ? (lang === 'ne' ? 'प्रमाणित' : 'Verified') : (lang === 'ne' ? 'जोखिम' : 'Risk')}</span>}</span>
                    </div>
                    <div className="cp-summary-row">
                      <span>{lang === 'ne' ? 'गन्तव्य' : 'Destination'}</span>
                      <span>{destObj?.flag ? destObj.flag + ' ' : ''}{dest} <span className={`cp-pill ${destObj ? (destSafe ? 'good' : 'bad') : 'warn'}`}>{!destObj ? (lang === 'ne' ? 'अज्ञात' : 'Unknown') : destSafe ? (lang === 'ne' ? 'सुरक्षित कोरिडोर' : 'Safe corridor') : (lang === 'ne' ? 'उच्च जोखिम' : 'High risk')}</span></span>
                    </div>
                    <div className="cp-summary-row">
                      <span>{lang === 'ne' ? 'काम' : 'Job'}</span>
                      <span>{job}</span>
                    </div>
                    <div className="cp-summary-row">
                      <span>{lang === 'ne' ? 'प्रतिज्ञा गरिएको तलब' : 'Promised wage'}</span>
                      <span>रु {wageNum.toLocaleString()}/mo <span className={`cp-pill ${wageTone === 'risk' ? 'bad' : wageTone === 'warn' ? 'warn' : 'good'}`}>{wageStatusLabel(wc.status, lang)}</span></span>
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
                    {nextLabel(step, !agency.trim(), lang)}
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
                    {verdict === 'safe' ? (lang === 'ne' ? 'यो योजना जानु सुरक्षित देखिन्छ।' : 'This plan appears safe to proceed.') : verdict === 'warn' ? (lang === 'ne' ? 'केही रातो झण्डाहरू छन्। जाँच गर्नुहोस्।' : 'Some red flags. Verify before going.') : (lang === 'ne' ? 'धेरै जोखिम कारकहरू, नजानुहोस्।' : 'Multiple risk factors. Do not proceed.')}
                  </div>
                </div>

                {checkResult && checkResult.reasons.length > 0 && (
                  <div className="cp-reasons-card">
                    <div className="cp-reasons-title">{lang === 'ne' ? 'मुख्य चेतावनी र झण्डाहरू' : 'Key flags & warnings'}</div>
                    {checkResult.reasons.map((r, i) => (
                      <div key={i} className="cp-reason-item">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                        <span>{r}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="cp-result-cards">
                  <div className={`cp-result-card ${!agency ? 'warn' : !agencyMatch ? 'warn' : agencyMatch.status === 'good' ? 'safe' : agencyMatch.status === 'warn' ? 'warn' : 'risk'}`}>
                    <div className="cp-result-header">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                      <span>{lang === 'ne' ? 'एजेन्सी जाँच' : 'Agency Check'}</span>
                      <span className={`cp-result-badge ${!agency ? 'warn' : !agencyMatch ? 'warn' : agencyMatch.status === 'good' ? 'safe' : agencyMatch.status === 'warn' ? 'warn' : 'risk'}`}>
                        {!agency ? (lang === 'ne' ? 'छाडिएको' : 'Skipped') : !agencyMatch ? (lang === 'ne' ? 'फेला परेन' : 'Not Found') : agencyMatch.status === 'good' ? (lang === 'ne' ? 'दर्तामा सक्रिय' : 'Licensed') : agencyMatch.status === 'warn' ? (lang === 'ne' ? 'सावधानी' : 'Caution') : (lang === 'ne' ? 'जोखिम' : 'Risk')}
                      </span>
                    </div>
                    <div className="cp-result-body">
                      {!agency ? (lang === 'ne' ? 'एजेन्सी जाँच छाडियो।' : 'Agency check was skipped.')
                      : !agencyMatch ? (lang === 'ne' ? 'यो एजेन्सी DoFE को दर्तामा फेला परेन। इजाजतप्राप्त संस्थाले मात्र कामदार पठाउन पाउँछन्।' : "This agency was not found in DoFE's register. Only licensed agencies may send workers abroad.")
                      : agencyMatch.entry ? (
                        <div className="cp-agency-detail">
                          <div className="cp-agency-field"><span className="cp-field-label">{lang === 'ne' ? 'नाम' : 'Name'}</span><span>{agencyMatch.entry.name}</span></div>
                          <div className="cp-agency-field"><span className="cp-field-label">{lang === 'ne' ? 'इजाजत नं.' : 'Licence No.'}</span><span>{agencyMatch.entry.permit_no || 'Not listed'}</span></div>
                          <div className="cp-agency-field"><span className="cp-field-label">{lang === 'ne' ? 'ठेगाना' : 'Address'}</span><span>{agencyMatch.entry.address || agencyMatch.entry.district || 'Not listed'}</span></div>
                          <div className="cp-agency-field"><span className="cp-field-label">{lang === 'ne' ? 'फोन' : 'Phone'}</span><span>{agencyMatch.entry.telephone || 'Not listed'}</span></div>
                          {agencyMatch.entry.website && <div className="cp-agency-field"><span className="cp-field-label">Web</span><span className="cp-field-url">{agencyMatch.entry.website}</span></div>}
                          <AgencyHistory agency={agencyMatch.entry} lang={lang === 'ne' ? 'ne' : 'en'} />
                        </div>
                      ) : (lang === 'ne' ? agencyMatch.msgNp : agencyMatch.msgEn)}
                    </div>
                  </div>

                  <div className={`cp-result-card ${!destObj ? 'warn' : destSafe ? 'safe' : 'risk'}`}>
                    <div className="cp-result-header">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                      <span>{lang === 'ne' ? 'गन्तव्य सुरक्षा' : 'Destination Safety'}</span>
                      <span className={`cp-result-badge ${!destObj ? 'warn' : destSafe ? 'safe' : 'risk'}`}>{!destObj ? (lang === 'ne' ? 'डेटा छैन' : 'No Data') : destSafe ? (lang === 'ne' ? 'सुरक्षित' : 'Safe') : (lang === 'ne' ? 'जोखिमपूर्ण' : 'Risky')}</span>
                    </div>
                    <div className="cp-result-body">
                      {!destObj
                        ? (lang === 'ne'
                          ? `${dest} हाम्रो डाटाबेसमा छैन। सावधानी अपनाउनुहोस्। कृपया आधिकारिक स्रोतहरू जाँच गर्नुहोस्।`
                          : `${dest} is not in our database. Proceed with caution and verify through official sources.`)
                        : destObj.conflictNote
                          ? `${lang === 'ne' ? destObj.conflictNoteNe : destObj.conflictNote}. ${destObj.deathsPer1000 !== null ? (lang === 'ne' ? `प्रति १,००० कामदारमा ${destObj.deathsPer1000} मृत्यु रिपोर्ट। ` : `${destObj.deathsPer1000} reported deaths per 1,000 workers sent. `) : ''}${lang === 'ne' ? 'सुरक्षा स्कोर' : 'Safety score'}: ${destObj.score}/100`
                          : (lang === 'ne'
                            ? `${destObj.name}: पठाइएका प्रति १,००० नेपाली कामदारमा ${destObj.deathsPer1000} जनाको मृत्यु रिपोर्ट भएको (वैदेशिक रोजगार बोर्डको तथ्यांक)${destObj.lowConfidence ? ', थोरै घटनामा आधारित' : ''}। सुरक्षा स्कोर: ${destObj.score}/100 (०=जोखिमपूर्ण, १००=बढी सुरक्षित)`
                            : `${destObj.name}: ${destObj.deathsPer1000} reported deaths per 1,000 Nepali workers sent (Foreign Employment Board data)${destObj.lowConfidence ? ', based on few cases' : ''}. Safety score: ${destObj.score}/100 (0=risky, 100=safer)`)}
                      {destObj && (
                        <div style={{ marginTop: 8 }}>
                          <Link className="cp-event-source" to={`/country/${destObj.flag}`}>{lang === 'ne' ? 'यो देशको वर्षौंको प्रवृत्ति हेर्नुहोस् →' : "See this country's trends over the years →"}</Link>
                        </div>
                      )}
                      {destMetrics?.costOfLivingIndex && (
                        <div className="cp-wage-ref" style={{ marginTop: 8 }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ verticalAlign: 'middle', marginRight: 4 }}><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                          {lang === 'ne'
                            ? `जीवनयापन सूचकांक: ${destMetrics.costOfLivingIndex} (विश्व औसत १००) · भाडा सहित: ${destMetrics.costOfLivingPlusRent}`
                            : `Cost of living index: ${destMetrics.costOfLivingIndex} (world avg 100) · With rent: ${destMetrics.costOfLivingPlusRent}`}
                        </div>
                      )}
                      {deathsByCause.length > 0 && (
                        <div className="cp-death-section">
                          <div className="cp-death-title">{lang === 'ne' ? 'मृत्यु कारण (२०२१/२२)' : 'Deaths by cause (2021/22)'}</div>
                          {/* Mini SVG donut chart */}
                          <div className="cp-mini-donut-wrap">
                            <svg className="cp-mini-donut" viewBox="0 0 80 80">
                              {(() => {
                                const total = deathsByCause.reduce((s, d) => s + d.count, 0)
                                let cumPct = 0
                                return deathsByCause.slice(0, 6).map((d, i) => {
                                  const pct = d.count / total
                                  const startAngle = cumPct * 360 - 90
                                  cumPct += pct
                                  const endAngle = cumPct * 360 - 90
                                  const sr = (Math.PI / 180) * startAngle
                                  const er = (Math.PI / 180) * endAngle
                                  const x1 = 40 + 30 * Math.cos(sr)
                                  const y1 = 40 + 30 * Math.sin(sr)
                                  const x2 = 40 + 30 * Math.cos(er)
                                  const y2 = 40 + 30 * Math.sin(er)
                                  const largeArc = pct > 0.5 ? 1 : 0
                                  const path = pct >= 1
                                    ? `M 40 10 A 30 30 0 1 1 39.9 10 Z`
                                    : `M 40 40 L ${x1} ${y1} A 30 30 0 ${largeArc} 1 ${x2} ${y2} Z`
                                  return <path key={d.cause} d={path} fill={chartColors[i % chartColors.length]} stroke="var(--bg-card)" strokeWidth="1.5" />
                                })
                              })()}
                              <circle cx="40" cy="40" r="18" fill="var(--bg-card)" />
                              <text x="40" y="44" textAnchor="middle" fill="var(--text)" fontSize="12" fontWeight="700">{deathsByCause.reduce((s, d) => s + d.count, 0)}</text>
                            </svg>
                            <div className="cp-mini-legend">
                              {deathsByCause.slice(0, 5).map((d, i) => {
                                return (
                                  <div key={d.cause} className="cp-mini-legend-item">
                                    <span className="cp-mini-dot" style={{ background: chartColors[i % chartColors.length] }} />
                                    <span className="cp-mini-lcause">{d.cause}</span>
                                    <span className="cp-mini-lcount">{d.count}</span>
                                  </div>
                                )
                              })}
                              {deathsByCause.length > 5 && (
                                <div className="cp-mini-legend-item">
                                  <span className="cp-mini-dot" style={{ background: '#90A4AE' }} />
                                  <span className="cp-mini-lcause">{lang === 'ne' ? `अन्य ${deathsByCause.length - 5}` : `+${deathsByCause.length - 5} more`}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={`cp-result-card ${wageTone}`}>
                    <div className="cp-result-header">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                      <span>{lang === 'ne' ? 'तलब जाँच' : 'Wage Check'}</span>
                      <span className={`cp-result-badge ${wageTone}`}>{wageStatusLabel(wc.status, lang)}</span>
                    </div>
                    <div className="cp-result-body">
                      <WageHint lang={lang} wc={wc} />
                    </div>
                    <div className="cp-result-bar">
                      <WageBar label={lang === 'ne' ? 'प्रतिज्ञा' : 'Promised'} value={wageNum} pct={barPct(wageNum)} tone={wageTone} small />
                      {wc.minimum && <WageBar label={lang === 'ne' ? 'न्यूनतम' : 'Minimum'} value={wc.minimum.npr} pct={barPct(wc.minimum.npr)} tone="warn" small />}
                      {wc.average && <WageBar label={lang === 'ne' ? 'ILO औसत' : 'ILO avg'} value={wc.average.npr} pct={barPct(wc.average.npr)} tone="safe" small />}
                    </div>
                  </div>
                </div>

                {alternatives.length > 0 && destObj && (
                  <div className="cp-result-card cp-alt-card">
                    <div className="cp-result-header">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/></svg>
                      <span>{lang === 'ne' ? 'वैकल्पिक सुरक्षित मार्ग' : 'Safer Alternative Routes'}</span>
                    </div>
                    <div className="cp-result-body" style={{ marginBottom: 8 }}>
                      {lang === 'ne'
                        ? `${dest} भन्दा उच्च सुरक्षा स्कोर भएका गन्तव्यहरू:`
                        : `Destinations with higher safety scores than ${dest}:`}
                    </div>
                    <div className="cp-alt-list">
                      {alternatives.map(a => {
                        const altWage = job ? (wageBenchmarks(a.name, job).minimum?.npr ?? null) : null
                        return (
                          <div key={a.name} className="cp-alt-item">
                            <div className="cp-alt-left">
                              <span className="wmd-dest-code">{a.flag}</span>
                              <span className="cp-alt-name">{a.name}</span>
                              <span className={`cp-alt-score ${a.safe ? 'safe' : ''}`}>{a.score}/100</span>
                            </div>
                            <div className="cp-alt-right">
                              {altWage && wageNum > 0 && (
                                <span className="cp-alt-wage">{lang === 'ne' ? 'न्यूनतम: ' : 'Min: '}रु {altWage.toLocaleString()}/mo</span>
                              )}
                              <span className={`cp-alt-badge ${a.safe ? 'safe' : 'warn'}`}>{a.safe ? (lang === 'ne' ? 'सुरक्षित' : 'Safe') : (lang === 'ne' ? 'ध्यान दिनुहोस्' : 'Caution')}</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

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

function wageStatusLabel(status: WageCheck['status'], lang: string): string {
  const ne = lang === 'ne'
  switch (status) {
    case 'below_minimum': return ne ? 'न्यूनतमभन्दा कम' : 'Below minimum'
    case 'too_high': return ne ? 'अवास्तविक रूपमा उच्च' : 'Suspiciously high'
    case 'ok': return ne ? 'यथार्थपरक' : 'Realistic'
    default: return ne ? 'डेटा छैन' : 'No benchmark'
  }
}

function WageHint({ lang, wc }: { lang: string; wc: WageCheck }) {
  const ne = lang === 'ne'
  const min = wc.minimum ? `रु ${wc.minimum.npr.toLocaleString()}` : ''
  const avg = wc.average ? `रु ${wc.average.npr.toLocaleString()}` : ''
  let text: string
  if (wc.status === 'below_minimum') {
    text = ne ? `⚠ यो गन्तव्यको कानुनी न्यूनतम तलब (${min}/महिना) भन्दा कम छ। यो गैरकानुनी हो।` : `⚠ Below the legal minimum wage there (${min}/mo). This is illegal underpayment.`
  } else if (wc.status === 'too_high') {
    text = ne ? `⚠ यो कामको औसत (${avg}/महिना) भन्दा धेरै बढी छ। दलालहरूले यस्तो प्रलोभन दिन्छन्। लिखित सम्झौता माग्नुहोस्।` : `⚠ Far above the average for this job (${avg}/mo). Brokers use offers like this as bait. Get it in a signed contract.`
  } else if (wc.status === 'ok') {
    text = ne ? '✓ यस काम र गन्तव्यको लागि यथार्थपरक दायरामा छ।' : '✓ In a realistic range for this job and destination.'
  } else {
    text = ne ? 'यो गन्तव्यको तलब डेटा हामीसँग छैन। DoFE मा सम्झौता जाँच गर्नुहोस्।' : 'We have no wage data for this destination. Check the contract with DoFE.'
  }
  const notes: string[] = []
  if (wc.minimumNote) notes.push(ne ? 'यहाँको न्यूनतम तलब नागरिकलाई मात्र लागू हुन्छ।' : 'The minimum wage there covers citizens only, not migrant workers.')
  if (wc.minimum && !wc.minimum.confirmed) notes.push(ne ? 'न्यूनतम तलब विदेशी कामदारलाई लागू हुन्छ कि पुष्टि भएको छैन।' : 'Not confirmed whether the minimum covers foreign workers.')
  if (wc.average) notes.push(ne ? 'ILO औसतमा नागरिकको तलब पनि समावेश छ।' : 'ILO average includes local citizens, so most migrant pay is lower.')
  return (
    <>
      <div>{text}</div>
      {notes.length > 0 && <div className="cp-wage-ref">{notes.join(' ')}</div>}
    </>
  )
}

function WageBar({ label, value, pct, tone, small }: { label: string; value: number; pct: string; tone: string; small?: boolean }) {
  const color = tone === 'risk' ? 'var(--red)' : tone === 'warn' ? 'var(--amber)' : 'var(--green)'
  if (small) {
    return (
      <div className="cp-result-bar-item">
        <span className="cp-bar-label">{label}</span>
        <div className="cp-bar-track-sm"><div className="cp-bar-fill-sm" style={{ width: pct, background: color }} /></div>
      </div>
    )
  }
  return (
    <div className="cp-ilo-row">
      <div className="cp-ilo-meta">
        <span>{label}</span>
        <span style={{ color }}>रु {value.toLocaleString()}</span>
      </div>
      <div className="cp-bar-track"><div className="cp-bar-fill" style={{ width: pct, background: color }} /></div>
    </div>
  )
}

/** Says where the button goes, so skipping the optional agency step is obvious. */
function nextLabel(step: number, agencyEmpty: boolean, lang: string): string {
  const ne = lang === 'ne'
  if (step === 0 && agencyEmpty) return ne ? 'छोड्नुहोस्, गन्तव्य छान्नुहोस् →' : 'Skip, choose destination →'
  const next = [
    ne ? 'अर्को: गन्तव्य →' : 'Next: destination →',
    ne ? 'अर्को: काम →' : 'Next: job →',
    ne ? 'अर्को: तलब →' : 'Next: wage →',
    ne ? 'समीक्षा →' : 'Review →',
  ]
  return next[step] ?? next[3]
}
