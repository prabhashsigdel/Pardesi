import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { LanguageProvider } from './i18n/LanguageContext'
import { ThemeProvider } from './i18n/ThemeContext'
import { lazy, Suspense } from 'react'

// Each page loads its own code and data only when opened.
const LandingPage = lazy(() => import('./LandingPage'))
const DashboardLayout = lazy(() => import('./DashboardLayout'))
const MapPage = lazy(() => import('./MapPage'))
const CheckPage = lazy(() => import('./CheckPage'))
const InsightsPage = lazy(() => import('./InsightsPage'))
const CountryPage = lazy(() => import('./CountryPage'))

function App() {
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
