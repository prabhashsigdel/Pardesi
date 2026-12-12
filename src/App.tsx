import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { LanguageProvider } from './i18n/LanguageContext'
import { ThemeProvider } from './i18n/ThemeContext'
import { lazy, Suspense, useEffect } from 'react'

// Each page has its own code chunk. The first page loads alone; the rest are
// fetched in the background right after, so switching pages is instant.
const pageImports = {
  landing: () => import('./LandingPage'),
  dashboard: () => import('./DashboardLayout'),
  map: () => import('./MapPage'),
  check: () => import('./CheckPage'),
  insights: () => import('./InsightsPage'),
  country: () => import('./CountryPage'),
}
const LandingPage = lazy(pageImports.landing)
const DashboardLayout = lazy(pageImports.dashboard)
const MapPage = lazy(pageImports.map)
const CheckPage = lazy(pageImports.check)
const InsightsPage = lazy(pageImports.insights)
const CountryPage = lazy(pageImports.country)

const PRELOAD_DELAY_MS = 1500

function usePreloadPages() {
  useEffect(() => {
    const id = window.setTimeout(() => {
      Object.values(pageImports).forEach(load => {
        load().catch(err => console.warn('Page preload failed', err))
      })
    }, PRELOAD_DELAY_MS)
    return () => window.clearTimeout(id)
  }, [])
}

function App() {
  usePreloadPages()
  return (
    <BrowserRouter>
      <LanguageProvider>
        <ThemeProvider>
          <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/dashboard" element={<DashboardLayout />} />
            <Route path="/check" element={<CheckPage />} />
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/country" element={<CountryPage />} />
            <Route path="/country/:iso3" element={<CountryPage />} />
          </Routes>
          </Suspense>
        </ThemeProvider>
      </LanguageProvider>
    </BrowserRouter>
  )
}

export default App
