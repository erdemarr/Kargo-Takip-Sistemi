/**
 * Kullanıcı Paneli - Kargo Gönderimi ve Takibi
 * Dosya: src/components/user/UserDashboard.js
 */

import React, { useState, useEffect } from 'react';
import { cargoAPI, stationAPI } from '../../services/api';
import MapView from '../map/MapView';
import './UserDashboard.css';

function UserDashboard() {
  const [activeTab, setActiveTab] = useState('create'); // create, my-cargos
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  
  // Yeni kargo state
  const [newCargo, setNewCargo] = useState({
    station_id: '',
    weight_kg: '',
    delivery_date: getTomorrowDate(),
  });
  
  // İstasyonlar ve kargolar
  const [stations, setStations] = useState([]);
  const [myCargos, setMyCargos] = useState([]);
  const [selectedCargo, setSelectedCargo] = useState(null);
  
  useEffect(() => {
    loadStations();
    if (activeTab === 'my-cargos') {
      loadMyCargos();
    }
  }, [activeTab]);
  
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
  // API CALLS
  // ============================================================
  
  async function loadStations() {
    try {
      const data = await stationAPI.getAll();
      setStations(data);
    } catch (err) {
      console.error('İstasyonlar yüklenemedi:', err);
    }
  }
  
  async function loadMyCargos() {
    setLoading(true);
    try {
      const data = await cargoAPI.getMyCargos();
      setMyCargos(data);
    } catch (err) {
      setError('Kargolar yüklenemedi');
    } finally {
      setLoading(false);
    }
  }
  
  async function handleCreateCargo(e) {
    e.preventDefault();
    clearMessages();
    setLoading(true);
    
    try {
      await cargoAPI.create(newCargo);
      setSuccess('Kargo başarıyla oluşturuldu!');
      setNewCargo({
        station_id: '',
        weight_kg: '',
        delivery_date: getTomorrowDate(),
      });
    } catch (err) {
      setError(err.response?.data?.error || 'Kargo oluşturulamadı');
    } finally {
      setLoading(false);
    }
  }
  
  async function handleViewCargoRoute(cargoId) {
    try {
      const data = await cargoAPI.getCargoRoute(cargoId);
      setSelectedCargo(data);
    } catch (err) {
      setError('Kargo bilgileri alınamadı');
    }
  }
  
  // ============================================================
  // RENDER
  // ============================================================
  
  return (
    <div className="user-dashboard">
      <div className="dashboard-header">
        <h1>📦 Kullanıcı Paneli</h1>
        <p>Kargo gönderimi ve takibi</p>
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
          className={activeTab === 'create' ? 'active' : ''}
          onClick={() => setActiveTab('create')}
        >
          📮 Yeni Kargo Gönder
        </button>
        <button
          className={activeTab === 'my-cargos' ? 'active' : ''}
          onClick={() => setActiveTab('my-cargos')}
        >
          📋 Kargolarım
        </button>
      </div>
      
      {/* Tab Content */}
      <div className="tab-content">
        {/* YENİ KARGO GÖNDER TAB */}
        {activeTab === 'create' && (
          <div className="create-cargo-section">
            <div className="panel">
              <h2>Yeni Kargo Gönderimi</h2>
              
              <form onSubmit={handleCreateCargo} className="cargo-form">
                <div className="form-group">
                  <label>Gönderilecek İstasyon: *</label>
                  <select
                    value={newCargo.station_id}
                    onChange={(e) =>
                      setNewCargo({ ...newCargo, station_id: e.target.value })
                    }
                    required
                  >
                    <option value="">İstasyon Seçin</option>
                    {stations.map((station) => (
                      <option key={station.station_id} value={station.station_id}>
                        {station.station_name}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="form-group">
                  <label>Kargo Ağırlığı (kg): *</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={newCargo.weight_kg}
                    onChange={(e) =>
                      setNewCargo({ ...newCargo, weight_kg: e.target.value })
                    }
                    placeholder="Örn: 5.5"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Teslimat Tarihi:</label>
                  <input
                    type="date"
                    value={newCargo.delivery_date}
                    onChange={(e) =>
                      setNewCargo({ ...newCargo, delivery_date: e.target.value })
                    }
                    min={getTomorrowDate()}
                  />
                </div>
                
                <button type="submit" disabled={loading} className="btn-primary btn-large">
                  {loading ? 'Gönderiliyor...' : '🚀 Kargo Gönder'}
                </button>
              </form>
            </div>
            
            {/* İstasyonlar Haritası */}
            <div className="panel">
              <h3>📍 Kocaeli İstasyonları</h3>
              <MapView
                stations={stations}
                showRoutes={false}
                height="400px"
              />
            </div>
          </div>
        )}
        
        {/* KARGOLARIM TAB */}
        {activeTab === 'my-cargos' && (
          <div className="my-cargos-section">
            {loading ? (
              <div className="loading">Yükleniyor...</div>
            ) : myCargos.length === 0 ? (
              <div className="empty-state">
                <p>📦 Henüz kargonuz bulunmuyor.</p>
                <button
                  onClick={() => setActiveTab('create')}
                  className="btn-primary"
                >
                  Yeni Kargo Gönder
                </button>
              </div>
            ) : (
              <>
                <div className="panel">
                  <h2>Kargolarım ({myCargos.length})</h2>
                  
                  <div className="cargo-list">
                    {myCargos.map((cargo) => (
                      <div key={cargo.cargo_id} className="cargo-card">
                        <div className="cargo-header">
                          <h3>Kargo #{cargo.cargo_id}</h3>
                          <span className={`status-badge status-${cargo.status}`}>
                            {getStatusText(cargo.status)}
                          </span>
                        </div>
                        
                        <div className="cargo-details">
                          <div className="detail-item">
                            <span className="label">📍 İstasyon:</span>
                            <span className="value">{cargo.station_name}</span>
                          </div>
                          <div className="detail-item">
                            <span className="label">⚖️ Ağırlık:</span>
                            <span className="value">{cargo.weight_kg} kg</span>
                          </div>
                          <div className="detail-item">
                            <span className="label">📅 Teslimat Tarihi:</span>
                            <span className="value">
                              {new Date(cargo.delivery_date).toLocaleDateString('tr-TR')}
                            </span>
                          </div>
                          <div className="detail-item">
                            <span className="label">🕐 Oluşturulma:</span>
                            <span className="value">
                              {new Date(cargo.created_at).toLocaleString('tr-TR')}
                            </span>
                          </div>
                        </div>
                        
                        {cargo.status === 'assigned' && (
                          <button
                            onClick={() => handleViewCargoRoute(cargo.cargo_id)}
                            className="btn-secondary btn-sm"
                          >
                            🗺️ Rotayı Görüntüle
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Seçili Kargo Rotası */}
                {selectedCargo && selectedCargo.route_order && (
                  <div className="panel">
                    <h3>🚚 Kargo Rota Bilgisi</h3>
                    <div className="route-info-box">
                      <p>
                        <strong>Araç:</strong> {selectedCargo.vehicle_name || 'Henüz atanmadı'}
                      </p>
                      <p>
                        <strong>Toplam Mesafe:</strong>{' '}
                        {selectedCargo.total_distance_km?.toFixed(2) || '-'} km
                      </p>
                      <p>
                        <strong>Tahmini Maliyet:</strong>{' '}
                        {selectedCargo.total_cost?.toFixed(2) || '-'} ₺
                      </p>
                    </div>
                    
                    {/* Harita burada gösterilebilir - tek bir istasyon için */}
                    <MapView
                      stations={[
                        {
                          station_id: selectedCargo.station_id,
                          station_name: selectedCargo.station_name,
                          latitude: selectedCargo.latitude,
                          longitude: selectedCargo.longitude,
                        },
                      ]}
                      showRoutes={false}
                      height="300px"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// YARDIMCI FONKSİYONLAR
// ============================================================

function getStatusText(status) {
  const statusMap = {
    pending: '⏳ Beklemede',
    assigned: '📦 Atandı',
    in_transit: '🚚 Yolda',
    delivered: '✅ Teslim Edildi',
  };
  return statusMap[status] || status;
}

export default UserDashboard;

// ============================================================
// CSS (UserDashboard.css)
// ============================================================

/*
.user-dashboard {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.dashboard-header {
  margin-bottom: 30px;
  text-align: center;
}

.dashboard-header h1 {
  color: #2c3e50;
  margin-bottom: 10px;
}

.dashboard-header p {
  color: #7f8c8d;
  font-size: 16px;
}

.alert {
  padding: 15px 20px;
  border-radius: 8px;
  margin-bottom: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.alert-error {
  background-color: #fee;
  color: #c33;
  border: 1px solid #fcc;
}

.alert-success {
  background-color: #efe;
  color: #3c3;
  border: 1px solid #cfc;
}

.alert button {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  color: inherit;
}

.tab-navigation {
  display: flex;
  gap: 10px;
  margin-bottom: 30px;
  border-bottom: 2px solid #ecf0f1;
}

.tab-navigation button {
  padding: 12px 24px;
  background: none;
  border: none;
  border-bottom: 3px solid transparent;
  cursor: pointer;
  font-size: 16px;
  font-weight: 500;
  color: #7f8c8d;
  transition: all 0.3s;
}

.tab-navigation button:hover {
  color: #2c3e50;
}

.tab-navigation button.active {
  color: #3498db;
  border-bottom-color: #3498db;
}

.panel {
  background: white;
  border-radius: 12px;
  padding: 30px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  margin-bottom: 20px;
}

.panel h2, .panel h3 {
  color: #2c3e50;
  margin-bottom: 20px;
}

.cargo-form {
  max-width: 600px;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
  color: #2c3e50;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 12px;
  border: 2px solid #ecf0f1;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 0.3s;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #3498db;
}

.btn-primary {
  background-color: #3498db;
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s;
}

.btn-primary:hover {
  background-color: #2980b9;
}

.btn-primary:disabled {
  background-color: #bdc3c7;
  cursor: not-allowed;
}

.btn-large {
  padding: 16px 32px;
  font-size: 18px;
  width: 100%;
}

.cargo-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 20px;
}

.cargo-card {
  border: 2px solid #ecf0f1;
  border-radius: 12px;
  padding: 20px;
  transition: box-shadow 0.3s;
}

.cargo-card:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}

.cargo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.status-badge {
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 14px;
  font-weight: 600;
}

.status-pending {
  background-color: #fff3cd;
  color: #856404;
}

.status-assigned {
  background-color: #d1ecf1;
  color: #0c5460;
}

.status-in_transit {
  background-color: #cce5ff;
  color: #004085;
}

.status-delivered {
  background-color: #d4edda;
  color: #155724;
}

.cargo-details {
  margin-bottom: 15px;
}

.detail-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #ecf0f1;
}

.detail-item .label {
  color: #7f8c8d;
  font-weight: 500;
}

.empty-state {
  text-align: center;
  padding: 60px 20px;
}

.empty-state p {
  font-size: 18px;
  color: #7f8c8d;
  margin-bottom: 20px;
}

.loading {
  text-align: center;
  padding: 40px;
  font-size: 18px;
  color: #7f8c8d;
}
*/