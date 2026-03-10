/**
 * API Service - Frontend
 * Backend API ile iletişim için merkezi servis
 * Dosya: src/services/api.js
 */

import axios from 'axios';

// Backend API URL'i
const API_BASE_URL = 'http://localhost:5000/api';

// Axios instance oluştur
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Session cookie'leri için
});

// Request interceptor - Her istekte token ekle
apiClient.interceptors.request.use(
  (config) => {
    // Token varsa header'a ekle (eğer token-based auth kullanılıyorsa)
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Hata yönetimi
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      // 401: Yetkisiz - Login sayfasına yönlendir
      if (error.response.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
      // 403: Yasak - Erişim reddedildi
      if (error.response.status === 403) {
        console.error('Bu işlem için yetkiniz yok');
      }
    }
    return Promise.reject(error);
  }
);

// ============================================================
// AUTHENTICATION API
// ============================================================

export const authAPI = {
  // Giriş yap
  login: async (username, password) => {
    const response = await apiClient.post('/login', { username, password });
    return response.data;
  },

  // Kayıt ol
  register: async (userData) => {
    const response = await apiClient.post('/register', userData);
    return response.data;
  },

  // Çıkış yap
  logout: async () => {
    const response = await apiClient.post('/logout');
    return response.data;
  },

  // Mevcut kullanıcı bilgisi
  getCurrentUser: async () => {
    const response = await apiClient.get('/me');
    return response.data;
  },
};

// ============================================================
// STATION API
// ============================================================

export const stationAPI = {
  // Tüm istasyonları getir
  getAll: async () => {
    const response = await apiClient.get('/stations');
    return response.data;
  },

  // Belirli bir istasyon getir
  getById: async (stationId) => {
    const response = await apiClient.get(`/stations/${stationId}`);
    return response.data;
  },

  // Yeni istasyon ekle (Admin)
  create: async (stationData) => {
    const response = await apiClient.post('/stations', stationData);
    return response.data;
  },

  // İstasyon güncelle (Admin)
  update: async (stationId, stationData) => {
    const response = await apiClient.put(`/stations/${stationId}`, stationData);
    return response.data;
  },

  // İstasyon sil (Admin)
  delete: async (stationId) => {
    const response = await apiClient.delete(`/stations/${stationId}`);
    return response.data;
  },
};

// ============================================================
// CARGO API
// ============================================================

export const cargoAPI = {
  // Yeni kargo oluştur
  create: async (cargoData) => {
    const response = await apiClient.post('/cargos', cargoData);
    return response.data;
  },

  // Kullanıcının kargolarını getir
  getMyCargos: async () => {
    const response = await apiClient.get('/cargos/my');
    return response.data;
  },

  // Kargo rota bilgisi
  getCargoRoute: async (cargoId) => {
    const response = await apiClient.get(`/cargos/${cargoId}/route`);
    return response.data;
  },
};

// ============================================================
// ROUTE PLANNING API
// ============================================================

export const routeAPI = {
  // Rota planlama yap (Admin)
  planRoutes: async (planData) => {
    const response = await apiClient.post('/routes/plan', planData);
    return response.data;
  },

  // Tüm seferleri getir
  getAllTrips: async (params = {}) => {
    const response = await apiClient.get('/trips', { params });
    return response.data;
  },

  // Sefer detayı getir
  getTripDetail: async (tripId) => {
    const response = await apiClient.get(`/trips/${tripId}`);
    return response.data;
  },

  // Senaryo oluştur (Test için)
  createScenario: async (scenarioData) => {
    const response = await apiClient.post('/scenarios', scenarioData);
    return response.data;
  },
};

// ============================================================
// STATISTICS API
// ============================================================

export const statsAPI = {
  // Özet istatistikler (Admin)
  getSummary: async (startDate, endDate) => {
    const params = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    
    const response = await apiClient.get('/statistics/summary', { params });
    return response.data;
  },
};

// ============================================================
// SYSTEM PARAMETERS API
// ============================================================

export const paramAPI = {
  // Parametreleri getir
  getAll: async () => {
    const response = await apiClient.get('/parameters');
    return response.data;
  },

  // Parametre güncelle
  update: async (paramKey, paramValue) => {
    const response = await apiClient.put(`/parameters/${paramKey}`, {
      param_value: paramValue,
    });
    return response.data;
  },
};

// ============================================================
// DISTANCE MATRIX API (Frontend'de kullanmak için)
// ============================================================

export const distanceAPI = {
  // Tüm mesafeleri getir
  getAll: async () => {
    const response = await apiClient.get('/distances');
    return response.data;
  },

  // İki istasyon arası mesafe
  getBetween: async (fromStationId, toStationId) => {
    const response = await apiClient.get(
      `/distances/${fromStationId}/${toStationId}`
    );
    return response.data;
  },
};

// ============================================================
// HEALTH CHECK
// ============================================================

export const healthCheck = async () => {
  try {
    const response = await apiClient.get('/health');
    return response.data;
  } catch (error) {
    console.error('API Health Check Failed:', error);
    return { status: 'error', message: error.message };
  }
};

// ============================================================
// ERROR HANDLING UTILITIES
// ============================================================

export const handleAPIError = (error) => {
  if (error.response) {
    // Backend'den gelen hata
    return {
      message: error.response.data.error || 'Bir hata oluştu',
      status: error.response.status,
      data: error.response.data,
    };
  } else if (error.request) {
    // İstek gönderildi ama cevap alınamadı
    return {
      message: 'Sunucuya bağlanılamıyor',
      status: 0,
    };
  } else {
    // İstek oluşturulurken hata
    return {
      message: error.message || 'Bilinmeyen bir hata oluştu',
      status: -1,
    };
  }
};

// ============================================================
// DEFAULT EXPORT
// ============================================================

export default {
  auth: authAPI,
  station: stationAPI,
  cargo: cargoAPI,
  route: routeAPI,
  stats: statsAPI,
  param: paramAPI,
  distance: distanceAPI,
  healthCheck,
  handleAPIError,
};