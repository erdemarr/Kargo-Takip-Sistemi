"""
Kocaeli İlçeleri Arası Gerçek Yol Mesafelerini Hesaplama
OpenStreetMap API kullanarak
"""

import requests
import time
import json
from itertools import combinations

# Kocaeli İlçe Koordinatları
STATIONS = {
    'Başiskele': {'lat': 40.7647, 'lon': 29.8169},
    'Çayırova': {'lat': 40.8201, 'lon': 29.3694},
    'Darıca': {'lat': 40.7694, 'lon': 29.3861},
    'Derince': {'lat': 40.7656, 'lon': 29.8333},
    'Dilovası': {'lat': 40.7814, 'lon': 29.5347},
    'Gebze': {'lat': 40.8027, 'lon': 29.4308},
    'Gölcük': {'lat': 40.7167, 'lon': 29.8167},
    'Kandıra': {'lat': 41.0711, 'lon': 30.1544},
    'Karamürsel': {'lat': 40.6931, 'lon': 29.6144},
    'Kartepe': {'lat': 40.7556, 'lon': 30.0358},
    'Körfez': {'lat': 40.7661, 'lon': 29.7508},
    'İzmit': {'lat': 40.7654, 'lon': 29.9404}
}

def get_route_distance_osrm(start_coords, end_coords):
    """
    OSRM (Open Source Routing Machine) API kullanarak yol mesafesi hesaplama
    Ücretsiz ve hızlı
    """
    url = f"http://router.project-osrm.org/route/v1/driving/{start_coords['lon']},{start_coords['lat']};{end_coords['lon']},{end_coords['lat']}"
    params = {
        'overview': 'false',
        'geometries': 'geojson'
    }
    
    try:
        response = requests.get(url, params=params, timeout=10)
        if response.status_code == 200:
            data = response.json()
            if data['code'] == 'Ok':
                # Mesafe metre cinsinden geliyor, km'ye çeviriyoruz
                distance_km = data['routes'][0]['distance'] / 1000
                duration_min = data['routes'][0]['duration'] / 60
                return round(distance_km, 2), round(duration_min, 0)
        return None, None
    except Exception as e:
        print(f"Hata: {e}")
        return None, None

def calculate_all_distances():
    """
    Tüm istasyonlar arası mesafeleri hesapla
    """
    station_list = list(STATIONS.keys())
    distances = {}
    
    print("🚗 Mesafe hesaplamaları başlıyor...")
    print(f"Toplam {len(station_list) * (len(station_list) - 1)} rota hesaplanacak\n")
    
    count = 0
    total = len(station_list) * (len(station_list) - 1)
    
    for i, station1 in enumerate(station_list):
        for j, station2 in enumerate(station_list):
            if i != j:
                count += 1
                print(f"[{count}/{total}] {station1} → {station2}", end=" ")
                
                dist, duration = get_route_distance_osrm(
                    STATIONS[station1], 
                    STATIONS[station2]
                )
                
                if dist:
                    distances[f"{station1}-{station2}"] = {
                        'distance_km': dist,
                        'duration_min': duration
                    }
                    print(f"✓ {dist} km, ~{duration} dk")
                else:
                    print("✗ Hesaplanamadı")
                
                # API'ye yük bindirmemek için kısa bekleme
                time.sleep(0.5)
    
    return distances

def generate_sql_inserts(distances, station_ids):
    """
    SQL INSERT komutlarını oluştur
    """
    sql_commands = []
    
    for route, data in distances.items():
        station1, station2 = route.split('-')
        from_id = station_ids[station1]
        to_id = station_ids[station2]
        
        sql = f"""INSERT INTO distances (from_station_id, to_station_id, distance_km, estimated_time_minutes) 
VALUES ({from_id}, {to_id}, {data['distance_km']}, {int(data['duration_min'])});"""
        sql_commands.append(sql)
    
    return sql_commands

def save_distance_matrix(distances):
    """
    Mesafe matrisini JSON olarak kaydet
    """
    with open('distance_matrix.json', 'w', encoding='utf-8') as f:
        json.dump(distances, f, ensure_ascii=False, indent=2)
    print("\n✓ Mesafe matrisi 'distance_matrix.json' dosyasına kaydedildi")

def create_distance_matrix_dict(distances):
    """
    Algoritmalarda kullanmak için mesafe matrisi dictionary'si oluştur
    """
    matrix = {}
    station_list = list(STATIONS.keys())
    
    for station in station_list:
        matrix[station] = {}
    
    for route, data in distances.items():
        station1, station2 = route.split('-')
        matrix[station1][station2] = data['distance_km']
    
    return matrix

# İstasyon ID'leri (veritabanındaki sırayla)
STATION_IDS = {
    'Başiskele': 1,
    'Çayırova': 2,
    'Darıca': 3,
    'Derince': 4,
    'Dilovası': 5,
    'Gebze': 6,
    'Gölcük': 7,
    'Kandıra': 8,
    'Karamürsel': 9,
    'Kartepe': 10,
    'Körfez': 11,
    'İzmit': 12
}

if __name__ == "__main__":
    print("="*60)
    print("KOCAELİ İLÇELERİ ARASI YOL MESAFELERİ HESAPLAMA")
    print("="*60)
    
    # Mesafeleri hesapla
    distances = calculate_all_distances()
    
    # JSON olarak kaydet
    save_distance_matrix(distances)
    
    # SQL komutlarını oluştur
    sql_commands = generate_sql_inserts(distances, STATION_IDS)
    
    # SQL dosyasına kaydet
    with open('insert_distances.sql', 'w', encoding='utf-8') as f:
        f.write("-- Kocaeli İlçeleri Arası Mesafeler\n")
        f.write("-- Otomatik oluşturuldu\n\n")
        f.write('\n'.join(sql_commands))
    
    print(f"\n✓ SQL komutları 'insert_distances.sql' dosyasına kaydedildi")
    print(f"✓ Toplam {len(distances)} rota hesaplandı")
    
    # Mesafe matrisini de oluştur
    matrix = create_distance_matrix_dict(distances)
    with open('distance_matrix_dict.json', 'w', encoding='utf-8') as f:
        json.dump(matrix, f, ensure_ascii=False, indent=2)
    
    print("\n" + "="*60)
    print("İŞLEM TAMAMLANDI! ✓")
    print("="*60)
    print("\nÇıktı Dosyaları:")
    print("1. distance_matrix.json - Ham mesafe verileri")
    print("2. distance_matrix_dict.json - Algoritma için hazır matrix")
    print("3. insert_distances.sql - Veritabanına eklenecek SQL komutları")