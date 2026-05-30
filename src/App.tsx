import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { LanguageProvider } from './i18n/LanguageContext'
import LandingPage from './LandingPage'
import DashboardLayout from './DashboardLayout'
import MapPage from './MapPage'
import CheckPage from './CheckPage'

function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/dashboard" element={<DashboardLayout />} />
          <Route path="/check" element={<CheckPage />} />
        </Routes>
      </LanguageProvider>
    </BrowserRouter>
  )
}

export default App
