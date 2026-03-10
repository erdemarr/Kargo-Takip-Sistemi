/**
 * Yol Bulma Algoritması - A* Algorithm
 * OpenStreetMap verileriyle gerçek yol çizimi
 * Dosya: src/utils/pathfinding.js
 */

import axios from 'axios';

// ============================================================
// A* ALGORITHM - YOL BULMA
// ============================================================

class PriorityQueue {
  constructor() {
    this.elements = [];
  }

  enqueue(element, priority) {
    this.elements.push({ element, priority });
    this.elements.sort((a, b) => a.priority - b.priority);
  }

  dequeue() {
    return this.elements.shift();
  }

  isEmpty() {
    return this.elements.length === 0;
  }
}

/**
 * Haversine formülü - İki koordinat arası mesafe (km)
 */
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Dünya yarıçapı (km)
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRadians(degrees) {
  return degrees * (Math.PI / 180);
}

/**
 * A* Algoritması
 * @param {Object} start - Başlangıç noktası {lat, lng}
 * @param {Object} goal - Hedef nokta {lat, lng}
 * @param {Array} roadNetwork - Yol ağı (OSM'den alınacak)
 * @returns {Array} - Koordinat dizisi
 */
function aStar(start, goal, roadNetwork) {
  const openSet = new PriorityQueue();
  const cameFrom = new Map();
  const gScore = new Map();
  const fScore = new Map();
  
  const startKey = `${start.lat},${start.lng}`;
  const goalKey = `${goal.lat},${goal.lng}`;
  
  gScore.set(startKey, 0);
  fScore.set(startKey, haversineDistance(start.lat, start.lng, goal.lat, goal.lng));
  openSet.enqueue(startKey, fScore.get(startKey));
  
  while (!openSet.isEmpty()) {
    const current = openSet.dequeue().element;
    
    if (current === goalKey) {
      return reconstructPath(cameFrom, current);
    }
    
    const neighbors = getNeighbors(current, roadNetwork);
    
    for (const neighbor of neighbors) {
      const [currentLat, currentLng] = current.split(',').map(Number);
      const [neighborLat, neighborLng] = neighbor.split(',').map(Number);
      
      const tentativeGScore =
        gScore.get(current) +
        haversineDistance(currentLat, currentLng, neighborLat, neighborLng);
      
      if (!gScore.has(neighbor) || tentativeGScore < gScore.get(neighbor)) {
        cameFrom.set(neighbor, current);
        gScore.set(neighbor, tentativeGScore);
        
        const h = haversineDistance(neighborLat, neighborLng, goal.lat, goal.lng);
        fScore.set(neighbor, tentativeGScore + h);
        
        openSet.enqueue(neighbor, fScore.get(neighbor));
      }
    }
  }
  
  // Yol bulunamadı, düz çizgi döndür
  return [start, goal];
}

function reconstructPath(cameFrom, current) {
  const path = [current];
  
  while (cameFrom.has(current)) {
    current = cameFrom.get(current);
    path.unshift(current);
  }
  
  return path.map((coord) => {
    const [lat, lng] = coord.split(',').map(Number);
    return { lat, lng };
  });
}

function getNeighbors(nodeKey, roadNetwork) {
  // Yol ağındaki komşu düğümleri bul
  // Bu gerçek implementasyonda OSM verisinden gelecek
  return [];
}

// ============================================================
// OSRM API - GERÇEK YOL ÇİZİMİ
// ============================================================

/**
 * OSRM (Open Source Routing Machine) kullanarak gerçek yol çizimi
 * @param {Array} waypoints - Koordinat dizisi [{lat, lng}, ...]
 * @returns {Promise<Object>} - Route bilgisi ve koordinatları
 */
export async function getRouteFromOSRM(waypoints) {
  try {
    // Waypoints'i OSRM formatına çevir: "lng,lat;lng,lat;..."
    const coordinates = waypoints
      .map((wp) => `${wp.lng},${wp.lat}`)
      .join(';');
    
    const url = `https://router.project-osrm.org/route/v1/driving/${coordinates}`;
    
    const response = await axios.get(url, {
      params: {
        overview: 'full',
        geometries: 'geojson',
        steps: true,
      },
    });
    
    if (response.data.code !== 'Ok') {
      throw new Error('Rota bulunamadı');
    }
    
    const route = response.data.routes[0];
    
    return {
      coordinates: route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      distance: route.distance / 1000, // metre -> km
      duration: route.duration / 60, // saniye -> dakika
      legs: route.legs,
    };
  } catch (error) {
    console.error('OSRM hatası:', error);
    
    // Hata durumunda düz çizgi döndür
    return {
      coordinates: waypoints,
      distance: calculateTotalDistance(waypoints),
      duration: 0,
      error: true,
    };
  }
}

/**
 * Çoklu rota çizimi (Sefer rotası için)
 * @param {Array} stations - İstasyon dizisi [{id, name, lat, lng}, ...]
 * @returns {Promise<Object>} - Tam rota bilgisi
 */
export async function getCompleteRoute(stations) {
  if (stations.length < 2) {
    return { coordinates: [], distance: 0, duration: 0 };
  }
  
  // İzmit başlangıç noktası
  const IZMIT = { lat: 40.7654, lng: 29.9404 };
  
  // Waypoints: İzmit -> İstasyon1 -> İstasyon2 -> ... -> İzmit
  const waypoints = [
    IZMIT,
    ...stations.map((s) => ({ lat: s.latitude || s.lat, lng: s.longitude || s.lng })),
    IZMIT,
  ];
  
  try {
    const route = await getRouteFromOSRM(waypoints);
    
    return {
      ...route,
      waypoints,
      stations,
    };
  } catch (error) {
    console.error('Rota çizim hatası:', error);
    return {
      coordinates: waypoints,
      distance: calculateTotalDistance(waypoints),
      duration: 0,
      error: true,
    };
  }
}

/**
 * İki nokta arası basit rota
 */
export async function getSimpleRoute(from, to) {
  return await getRouteFromOSRM([from, to]);
}

// ============================================================
// YARDIMCI FONKSİYONLAR
// ============================================================

/**
 * Toplam mesafe hesaplama
 */
function calculateTotalDistance(waypoints) {
  let totalDistance = 0;
  
  for (let i = 0; i < waypoints.length - 1; i++) {
    const from = waypoints[i];
    const to = waypoints[i + 1];
    totalDistance += haversineDistance(from.lat, from.lng, to.lat, to.lng);
  }
  
  return totalDistance;
}

/**
 * Polyline decode (Google Maps Polyline format)
 */
export function decodePolyline(encoded) {
  const poly = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  
  while (index < encoded.length) {
    let b;
    let shift = 0;
    let result = 0;
    
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;
    
    shift = 0;
    result = 0;
    
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;
    
    poly.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  
  return poly;
}

/**
 * Rota renklerini oluştur (farklı araçlar için)
 */
export function getRouteColor(index) {
  const colors = [
    '#FF6B6B', // Kırmızı
    '#4ECDC4', // Turkuaz
    '#45B7D1', // Mavi
    '#FFA07A', // Turuncu
    '#98D8C8', // Yeşil
    '#F7DC6F', // Sarı
    '#BB8FCE', // Mor
    '#85C1E2', // Açık Mavi
  ];
  
  return colors[index % colors.length];
}

/**
 * Harita sınırlarını hesapla (Bounds)
 */
export function calculateBounds(coordinates) {
  if (!coordinates || coordinates.length === 0) {
    return null;
  }
  
  let minLat = coordinates[0].lat;
  let maxLat = coordinates[0].lat;
  let minLng = coordinates[0].lng;
  let maxLng = coordinates[0].lng;
  
  coordinates.forEach((coord) => {
    minLat = Math.min(minLat, coord.lat);
    maxLat = Math.max(maxLat, coord.lat);
    minLng = Math.min(minLng, coord.lng);
    maxLng = Math.max(maxLng, coord.lng);
  });
  
  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
}

/**
 * Mesafe formatla (km)
 */
export function formatDistance(km) {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(2)} km`;
}

/**
 * Süre formatla (dakika)
 */
export function formatDuration(minutes) {
  if (minutes < 60) {
    return `${Math.round(minutes)} dk`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `${hours} sa ${mins} dk`;
}

// ============================================================
// EXPORTS
// ============================================================

export default {
  getRouteFromOSRM,
  getCompleteRoute,
  getSimpleRoute,
  haversineDistance,
  decodePolyline,
  getRouteColor,
  calculateBounds,
  formatDistance,
  formatDuration,
};