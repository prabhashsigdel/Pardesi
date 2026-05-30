import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { LanguageProvider } from './i18n/LanguageContext'
import { ThemeProvider } from './i18n/ThemeContext'
import LandingPage from './LandingPage'
import DashboardLayout from './DashboardLayout'
import MapPage from './MapPage'
import CheckPage from './CheckPage'
import InsightsPage from './InsightsPage'

function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <ThemeProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/dashboard" element={<DashboardLayout />} />
            <Route path="/check" element={<CheckPage />} />
            <Route path="/insights" element={<InsightsPage />} />
          </Routes>
        </ThemeProvider>
      </LanguageProvider>
    </BrowserRouter>
  )
}

export default App
