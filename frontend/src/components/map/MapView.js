/**
 * Harita Komponenti - Leaflet ile OSM Haritası
 * Dosya: src/components/map/MapView.js
 */

import React, { useEffect, useState, useRef } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getCompleteRoute, getRouteColor, calculateBounds } from '../../utils/pathfinding';

// Marker icon fix (Leaflet + Webpack sorunu)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

// ============================================================
// CUSTOM MARKER ICONS
// ============================================================

const createCustomIcon = (color, label) => {
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div style="
        background-color: ${color};
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: bold;
        font-size: 14px;
      ">
        ${label || ''}
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -15],
  });
};

const stationIcon = createCustomIcon('#3388ff', 'S');
const izmitIcon = createCustomIcon('#e74c3c', 'İ');

// ============================================================
// FIT BOUNDS COMPONENT
// ============================================================

function FitBounds({ bounds }) {
  const map = useMap();
  
  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [bounds, map]);
  
  return null;
}

// ============================================================
// ROUTE LAYER COMPONENT
// ============================================================

function RouteLayer({ routes, showLabels = true }) {
  const [routeCoordinates, setRouteCoordinates] = useState([]);
  const [loading, setLoading] = useState(false);
  
  useEffect(() => {
    if (!routes || routes.length === 0) {
      setRouteCoordinates([]);
      return;
    }
    
    const fetchRoutes = async () => {
      setLoading(true);
      const allRoutes = [];
      
      for (let i = 0; i < routes.length; i++) {
        const route = routes[i];
        
        try {
          const routeData = await getCompleteRoute(route.stations);
          allRoutes.push({
            ...routeData,
            vehicleName: route.vehicle_name,
            color: getRouteColor(i),
            index: i,
          });
        } catch (error) {
          console.error('Rota çizim hatası:', error);
        }
      }
      
      setRouteCoordinates(allRoutes);
      setLoading(false);
    };
    
    fetchRoutes();
  }, [routes]);
  
  if (loading) {
    return <div className="map-loading">Rotalar yükleniyor...</div>;
  }
  
  return (
    <>
      {routeCoordinates.map((route, idx) => (
        <Polyline
          key={idx}
          positions={route.coordinates.map((c) => [c.lat, c.lng])}
          pathOptions={{
            color: route.color,
            weight: 4,
            opacity: 0.7,
          }}
        >
          {showLabels && (
            <Popup>
              <div>
                <strong>{route.vehicleName}</strong>
                <br />
                Mesafe: {route.distance?.toFixed(2)} km
                <br />
                Süre: ~{Math.round(route.duration)} dk
              </div>
            </Popup>
          )}
        </Polyline>
      ))}
    </>
  );
}

// ============================================================
// MAIN MAP COMPONENT
// ============================================================

function MapView({
  stations = [],
  routes = [],
  center = [40.7654, 29.9404], // İzmit
  zoom = 10,
  height = '600px',
  showRoutes = true,
  onStationClick = null,
}) {
  const [bounds, setBounds] = useState(null);
  const mapRef = useRef();
  
  // İzmit (Kocaeli Üniversitesi) merkez konumu
  const IZMIT_CENTER = { lat: 40.7654, lng: 29.9404 };
  
  useEffect(() => {
    // Harita sınırlarını hesapla
    if (stations.length > 0) {
      const allCoords = [
        IZMIT_CENTER,
        ...stations.map((s) => ({
          lat: s.latitude || s.lat,
          lng: s.longitude || s.lng,
        })),
      ];
      
      const calculatedBounds = calculateBounds(allCoords);
      setBounds(calculatedBounds);
    }
  }, [stations]);
  
  return (
    <div style={{ height, width: '100%', position: 'relative' }}>
      <MapContainer
        center={center}
        zoom={zoom}
        style={{ height: '100%', width: '100%' }}
        ref={mapRef}
      >
        {/* OpenStreetMap Tile Layer */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        {/* Sınırları ayarla */}
        {bounds && <FitBounds bounds={bounds} />}
        
        {/* İzmit (Kocaeli Üniversitesi) Marker */}
        <Marker
          position={[IZMIT_CENTER.lat, IZMIT_CENTER.lng]}
          icon={izmitIcon}
        >
          <Popup>
            <div>
              <strong>Kocaeli Üniversitesi</strong>
              <br />
              Merkez Kampüs - İzmit
              <br />
              <em>Başlangıç/Bitiş Noktası</em>
            </div>
          </Popup>
        </Marker>
        
        {/* İstasyon Marker'ları */}
        {stations.map((station, index) => (
          <Marker
            key={station.station_id || station.id || index}
            position={[
              station.latitude || station.lat,
              station.longitude || station.lng,
            ]}
            icon={stationIcon}
            eventHandlers={{
              click: () => {
                if (onStationClick) {
                  onStationClick(station);
                }
              },
            }}
          >
            <Popup>
              <div>
                <strong>{station.station_name || station.name}</strong>
                {station.cargo_count !== undefined && (
                  <>
                    <br />
                    Kargo Sayısı: {station.cargo_count}
                    <br />
                    Toplam Ağırlık: {station.total_weight} kg
                  </>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
        
        {/* Rota Katmanları */}
        {showRoutes && routes && routes.length > 0 && (
          <RouteLayer routes={routes} />
        )}
      </MapContainer>
      
      {/* Rota Açıklamaları (Legend) */}
      {showRoutes && routes && routes.length > 0 && (
        <div
          style={{
            position: 'absolute',
            bottom: '20px',
            right: '20px',
            backgroundColor: 'white',
            padding: '15px',
            borderRadius: '8px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
            zIndex: 1000,
            maxWidth: '250px',
          }}
        >
          <strong>Araç Rotaları</strong>
          <div style={{ marginTop: '10px' }}>
            {routes.map((route, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  marginBottom: '8px',
                  fontSize: '14px',
                }}
              >
                <div
                  style={{
                    width: '20px',
                    height: '4px',
                    backgroundColor: getRouteColor(idx),
                    marginRight: '10px',
                    borderRadius: '2px',
                  }}
                />
                <span>
                  {route.vehicle_name} ({route.total_weight?.toFixed(0)} kg)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default MapView;

// ============================================================
// STYLES (MapView.css - Ayrı dosyada olabilir)
// ============================================================

/*
.map-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: white;
  padding: 20px 40px;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  z-index: 1000;
  font-weight: 600;
  color: #2c3e50;
}

.custom-marker {
  background: none;
  border: none;
}

.leaflet-container {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
    'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue',
    sans-serif;
}
*/