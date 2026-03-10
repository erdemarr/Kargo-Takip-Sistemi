/**
 * Admin Dashboard - Rota Planlama ve Yönetim
 * Dosya: src/components/admin/Dashboard.js
 */

import React, { useState, useEffect } from 'react';
import { routeAPI, stationAPI, statsAPI, cargoAPI } from '../../services/api';
import MapView from '../map/MapView';
import './AdminDashboard.css';

function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('planning'); // planning, stations, statistics
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  
  // Rota Planlama State
  const [planningDate, setPlanningDate] = useState(getTomorrowDate());
  const [problemType, setProblemType] = useState('unlimited');
  const [maxVehicles, setMaxVehicles] = useState(3);
  const [plannedRoutes, setPlannedRoutes] = useState(null);
  
  // İstasyonlar
  const [stations, setStations] = useState([]);
  const [newStation, setNewStation] = useState({
    station_name: '',
    latitude: '',
    longitude: '',
  });
  
  // İstatistikler
  const [statistics, setStatistics] = useState(null);
  
  // Senaryo Oluşturma
  const [scenarioName, setScenarioName] = useState('Senaryo 1');
  const [scenarioData, setScenarioData] = useState([]);
  
  useEffect(() => {
    loadStations();
  }, []);
  
  // ============================================================
  // YARDIMCI FONKSİYONLAR
  // ============================================================
  
  function getTomorrowDate() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  }
  
  function clearMessages() {
    setError(null);
    setSuccess(null);
  }
  
  // ============================================================
  // İSTASYON YÖNETİMİ
  // ============================================================
  
  async function loadStations() {
    try {
      const data = await stationAPI.getAll();
      setStations(data);
    } catch (err) {
      setError('İstasyonlar yüklenemedi');
    }
  }
  
  async function handleAddStation(e) {
    e.preventDefault();
    clearMessages();
    setLoading(true);
    
    try {
      await stationAPI.create(newStation);
      setSuccess('İstasyon başarıyla eklendi');
      setNewStation({ station_name: '', latitude: '', longitude: '' });
      loadStations();
    } catch (err) {
      setError(err.response?.data?.error || 'İstasyon eklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  }
  
  async function handleDeleteStation(stationId) {
    if (!window.confirm('Bu istasyonu silmek istediğinize emin misiniz?')) {
      return;
    }
    
    try {
      await stationAPI.delete(stationId);
      setSuccess('İstasyon silindi');
      loadStations();
    } catch (err) {
      setError('İstasyon silinemedi');
    }
  }
  
  // ============================================================
  // SENARYO OLUŞTURMA
  // ============================================================
  
  function loadPredefinedScenario(scenarioNum) {
    const scenarios = {
      1: [
        { station_id: 1, cargo_count: 10, total_weight: 120 },
        { station_id: 2, cargo_count: 8, total_weight: 80 },
        { station_id: 3, cargo_count: 15, total_weight: 200 },
        { station_id: 4, cargo_count: 10, total_weight: 150 },
        { station_id: 5, cargo_count: 12, total_weight: 180 },
        { station_id: 6, cargo_count: 5, total_weight: 70 },
        { station_id: 7, cargo_count: 7, total_weight: 90 },
        { station_id: 8, cargo_count: 6, total_weight: 60 },
        { station_id: 9, cargo_count: 9, total_weight: 110 },
        { station_id: 10, cargo_count: 11, total_weight: 130 },
        { station_id: 11, cargo_count: 6, total_weight: 75 },
        { station_id: 12, cargo_count: 14, total_weight: 160 },
      ],
      2: [
        { station_id: 1, cargo_count: 40, total_weight: 200 },
        { station_id: 2, cargo_count: 35, total_weight: 175 },
        { station_id: 3, cargo_count: 10, total_weight: 150 },
        { station_id: 4, cargo_count: 5, total_weight: 100 },
        { station_id: 6, cargo_count: 8, total_weight: 120 },
        { station_id: 12, cargo_count: 20, total_weight: 160 },
      ],
      3: [
        { station_id: 2, cargo_count: 3, total_weight: 700 },
        { station_id: 5, cargo_count: 4, total_weight: 800 },
        { station_id: 6, cargo_count: 5, total_weight: 900 },
        { station_id: 12, cargo_count: 5, total_weight: 300 },
      ],
      4: [
        { station_id: 1, cargo_count: 30, total_weight: 300 },
        { station_id: 7, cargo_count: 15, total_weight: 220 },
        { station_id: 8, cargo_count: 5, total_weight: 250 },
        { station_id: 9, cargo_count: 20, total_weight: 180 },
        { station_id: 10, cargo_count: 10, total_weight: 200 },
        { station_id: 11, cargo_count: 8, total_weight: 400 },
      ],
    };
    
    setScenarioData(scenarios[scenarioNum] || []);
    setScenarioName(`Senaryo ${scenarioNum}`);
  }
  
  async function handleCreateScenario() {
    clearMessages();
    setLoading(true);
    
    try {
      await routeAPI.createScenario({
        name: scenarioName,
        date: planningDate,
        cargo_data: scenarioData,
      });
      setSuccess(`${scenarioName} başarıyla oluşturuldu`);
    } catch (err) {
      setError(err.response?.data?.error || 'Senaryo oluşturulamadı');
    } finally {
      setLoading(false);
    }
  }
  
  // ============================================================
  // ROTA PLANLAMA
  // ============================================================
  
  async function handlePlanRoutes() {
    clearMessages();
    setLoading(true);
    
    try {
      const result = await routeAPI.planRoutes({
        date: planningDate,
        problem_type: problemType,
        max_vehicles: maxVehicles,
      });
      
      setPlannedRoutes(result);
      setSuccess('Rota planlaması başarıyla tamamlandı!');
    } catch (err) {
      setError(err.response?.data?.error || 'Rota planlaması yapılamadı');
    } finally {
      setLoading(false);
    }
  }
  
  // ============================================================
  // İSTATİSTİKLER
  // ============================================================
  
  async function loadStatistics() {
    setLoading(true);
    try {
      const data = await statsAPI.getSummary();
      setStatistics(data);
    } catch (err) {
      setError('İstatistikler yüklenemedi');
    } finally {
      setLoading(false);
    }
  }
  
  useEffect(() => {
    if (activeTab === 'statistics') {
      loadStatistics();
    }
  }, [activeTab]);
  
  // ============================================================
  // RENDER
  // ============================================================
  
  return (
    <div className="admin-dashboard">
      <div className="dashboard-header">
        <h1>🚚 Admin Panel - Kargo İşletme Sistemi</h1>
      </div>
      
      {/* Mesajlar */}
      {error && (
        <div className="alert alert-error">
          ❌ {error}
          <button onClick={clearMessages}>×</button>
        </div>
      )}
      
      {success && (
        <div className="alert alert-success">
          ✅ {success}
          <button onClick={clearMessages}>×</button>
        </div>
      )}
      
      {/* Tab Navigation */}
      <div className="tab-navigation">
        <button
          className={activeTab === 'planning' ? 'active' : ''}
          onClick={() => setActiveTab('planning')}
        >
          📋 Rota Planlama
        </button>
        <button
          className={activeTab === 'stations' ? 'active' : ''}
          onClick={() => setActiveTab('stations')}
        >
          📍 İstasyon Yönetimi
        </button>
        <button
          className={activeTab === 'statistics' ? 'active' : ''}
          onClick={() => setActiveTab('statistics')}
        >
          📊 İstatistikler
        </button>
      </div>
      
      {/* Tab Content */}
      <div className="tab-content">
        {/* ROTA PLANLAMA TAB */}
        {activeTab === 'planning' && (
          <div className="planning-section">
            <div className="panel">
              <h2>Rota Planlama</h2>
              
              {/* Senaryo Yükleme */}
              <div className="scenario-loader">
                <h3>Örnek Senaryo Yükle</h3>
                <div className="scenario-buttons">
                  {[1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      onClick={() => loadPredefinedScenario(num)}
                      className="btn-secondary"
                    >
                      Senaryo {num}
                    </button>
                  ))}
                </div>
                
                {scenarioData.length > 0 && (
                  <div className="scenario-preview">
                    <h4>{scenarioName}</h4>
                    <p>
                      Toplam Kargo: {scenarioData.reduce((sum, s) => sum + s.cargo_count, 0)} adet
                      <br />
                      Toplam Ağırlık: {scenarioData.reduce((sum, s) => sum + s.total_weight, 0)} kg
                    </p>
                    <button onClick={handleCreateScenario} disabled={loading} className="btn-primary">
                      Senaryoyu Oluştur
                    </button>
                  </div>
                )}
              </div>
              
              <hr />
              
              {/* Planlama Formu */}
              <div className="planning-form">
                <h3>Rota Planlaması Yap</h3>
                
                <div className="form-group">
                  <label>Planlama Tarihi:</label>
                  <input
                    type="date"
                    value={planningDate}
                    onChange={(e) => setPlanningDate(e.target.value)}
                    min={getTomorrowDate()}
                  />
                </div>
                
                <div className="form-group">
                  <label>Problem Tipi:</label>
                  <select value={problemType} onChange={(e) => setProblemType(e.target.value)}>
                    <option value="unlimited">Sınırsız Araç (Minimum Maliyet)</option>
                    <option value="limited">Belirli Sayıda Araç (Maksimum Kargo)</option>
                  </select>
                </div>
                
                {problemType === 'limited' && (
                  <div className="form-group">
                    <label>Maksimum Araç Sayısı:</label>
                    <input
                      type="number"
                      value={maxVehicles}
                      onChange={(e) => setMaxVehicles(parseInt(e.target.value))}
                      min="1"
                      max="10"
                    />
                  </div>
                )}
                
                <button
                  onClick={handlePlanRoutes}
                  disabled={loading}
                  className="btn-primary btn-large"
                >
                  {loading ? 'Planlama Yapılıyor...' : '🚀 Rotayı Planla'}
                </button>
              </div>
            </div>
            
            {/* Planlama Sonuçları */}
            {plannedRoutes && (
              <div className="panel results-panel">
                <h2>📊 Planlama Sonuçları</h2>
                
                <div className="summary-cards">
                  <div className="card">
                    <div className="card-label">Kullanılan Araç</div>
                    <div className="card-value">{plannedRoutes.vehicles_used}</div>
                  </div>
                  <div className="card">
                    <div className="card-label">Toplam Kargo</div>
                    <div className="card-value">{plannedRoutes.total_cargo_count}</div>
                  </div>
                  <div className="card">
                    <div className="card-label">Toplam Mesafe</div>
                    <div className="card-value">{plannedRoutes.total_distance.toFixed(2)} km</div>
                  </div>
                  <div className="card">
                    <div className="card-label">Toplam Maliyet</div>
                    <div className="card-value">{plannedRoutes.total_cost.toFixed(2)} ₺</div>
                  </div>
                </div>
                
                {/* Rota Detayları */}
                <div className="route-details">
                  <h3>Araç Rotaları</h3>
                  {plannedRoutes.routes.map((route, idx) => (
                    <div key={idx} className="route-card">
                      <h4>
                        🚚 {route.vehicle_name} (Kapasite: {route.capacity} kg)
                      </h4>
                      <div className="route-info">
                        <p>
                          <strong>Yük:</strong> {route.total_weight.toFixed(1)} kg /{' '}
                          {route.capacity} kg (
                          {((route.total_weight / route.capacity) * 100).toFixed(1)}%)
                        </p>
                        <p>
                          <strong>Mesafe:</strong> {route.total_distance.toFixed(2)} km
                        </p>
                        <p>
                          <strong>Maliyet:</strong> {route.total_cost.toFixed(2)} ₺
                        </p>
                        <p>
                          <strong>Duraklar:</strong> İzmit →{' '}
                          {route.stations.map((s) => s.station_name).join(' → ')} → İzmit
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                
                {/* Harita */}
                <div className="map-container">
                  <h3>🗺️ Rota Haritası</h3>
                  <MapView
                    stations={plannedRoutes.routes.flatMap((r) => r.stations)}
                    routes={plannedRoutes.routes}
                    showRoutes={true}
                    height="500px"
                  />
                </div>
              </div>
            )}
          </div>
        )}
        
        {/* İSTASYON YÖNETİMİ TAB */}
        {activeTab === 'stations' && (
          <div className="stations-section">
            <div className="panel">
              <h2>İstasyon Ekle</h2>
              <form onSubmit={handleAddStation} className="station-form">
                <div className="form-group">
                  <label>İstasyon Adı:</label>
                  <input
                    type="text"
                    value={newStation.station_name}
                    onChange={(e) =>
                      setNewStation({ ...newStation, station_name: e.target.value })
                    }
                    required
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>Enlem (Latitude):</label>
                    <input
                      type="number"
                      step="0.000001"
                      value={newStation.latitude}
                      onChange={(e) =>
                        setNewStation({ ...newStation, latitude: e.target.value })
                      }
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>Boylam (Longitude):</label>
                    <input
                      type="number"
                      step="0.000001"
                      value={newStation.longitude}
                      onChange={(e) =>
                        setNewStation({ ...newStation, longitude: e.target.value })
                      }
                      required
                    />
                  </div>
                </div>
                
                <button type="submit" disabled={loading} className="btn-primary">
                  ➕ İstasyon Ekle
                </button>
              </form>
            </div>
            
            <div className="panel">
              <h2>Mevcut İstasyonlar</h2>
              <div className="stations-list">
                {stations.map((station) => (
                  <div key={station.station_id} className="station-item">
                    <div className="station-info">
                      <strong>{station.station_name}</strong>
                      <span>
                        📍 {station.latitude.toFixed(6)}, {station.longitude.toFixed(6)}
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeleteStation(station.station_id)}
                      className="btn-danger btn-sm"
                    >
                      🗑️ Sil
                    </button>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="map-container">
              <h3>🗺️ İstasyon Haritası</h3>
              <MapView
                stations={stations}
                showRoutes={false}
                height="400px"
              />
            </div>
          </div>
        )}
        
        {/* İSTATİSTİKLER TAB */}
        {activeTab === 'statistics' && (
          <div className="statistics-section">
            {statistics ? (
              <>
                <div className="panel">
                  <h2>Genel İstatistikler</h2>
                  <div className="stats-grid">
                    <div className="stat-card">
                      <h3>Toplam Sefer</h3>
                      <p className="stat-value">
                        {statistics.trip_statistics?.total_trips || 0}
                      </p>
                    </div>
                    <div className="stat-card">
                      <h3>Toplam Mesafe</h3>
                      <p className="stat-value">
                        {statistics.trip_statistics?.total_distance?.toFixed(2) || 0} km
                      </p>
                    </div>
                    <div className="stat-card">
                      <h3>Toplam Maliyet</h3>
                      <p className="stat-value">
                        {statistics.trip_statistics?.total_cost?.toFixed(2) || 0} ₺
                      </p>
                    </div>
                    <div className="stat-card">
                      <h3>Ortalama Sefer Maliyeti</h3>
                      <p className="stat-value">
                        {statistics.trip_statistics?.avg_cost_per_trip?.toFixed(2) || 0} ₺
                      </p>
                    </div>
                  </div>
                </div>
                
                <div className="panel">
                  <h2>Araç Kullanım İstatistikleri</h2>
                  <table className="stats-table">
                    <thead>
                      <tr>
                        <th>Araç</th>
                        <th>Sefer Sayısı</th>
                        <th>Toplam Mesafe (km)</th>
                        <th>Toplam Maliyet (₺)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statistics.vehicle_statistics?.map((vehicle, idx) => (
                        <tr key={idx}>
                          <td>{vehicle.vehicle_name}</td>
                          <td>{vehicle.trip_count}</td>
                          <td>{vehicle.total_distance?.toFixed(2) || 0}</td>
                          <td>{vehicle.total_cost?.toFixed(2) || 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="loading">Yükleniyor...</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminDashboard;