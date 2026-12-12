import AppHeader from './AppHeader'
import WorldMapDashboard from './WorldMapDashboard'
import './MapPage.css'

function MapPage() {
  return (
    <div className="map-page">
      <AppHeader current="map" />
      <div className="map-full">
        <WorldMapDashboard interactive />
      </div>
    </div>
  )
}

export default MapPage
