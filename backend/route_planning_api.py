"""
Rota Planlama API - Flask Backend'e Eklenecek
route_optimizer.py modülünü kullanır
"""

from flask import Blueprint, request, jsonify
from datetime import datetime, timedelta
import json
from route_optimizer import (
    Station, Vehicle, GeneticAlgorithmVRP, 
    print_solution
)
from functools import wraps

# Blueprint oluştur
route_bp = Blueprint('routes', __name__)

# Admin decorator (app.py'den import edilmeli)
def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        from flask import session
        if 'user_id' not in session:
            return jsonify({'error': 'Giriş yapmanız gerekiyor'}), 401
        if session.get('user_type') != 'admin':
            return jsonify({'error': 'Bu işlem için yetkiniz yok'}), 403
        return f(*args, **kwargs)
    return decorated_function

# ============================================================
# MESAFE MATRİSİNİ YÜKLE
# ============================================================

def load_distance_matrix(conn):
    """Veritabanından mesafe matrisini yükle"""
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT from_station_id, to_station_id, distance_km FROM distances")
    distances = cursor.fetchall()
    cursor.close()
    
    distance_matrix = {}
    for d in distances:
        key = (d['from_station_id'], d['to_station_id'])
        distance_matrix[key] = d['distance_km']
    
    return distance_matrix

# ============================================================
# SENARYO YÜKLEME VE KAYDETME
# ============================================================

@route_bp.route('/api/scenarios', methods=['POST'])
@admin_required
def create_scenario():
    """
    Yeni senaryo oluştur (test için kargo verileri)
    Body: {
        "name": "Senaryo 1",
        "date": "2025-12-13",
        "cargo_data": [
            {"station_id": 1, "cargo_count": 10, "total_weight": 120},
            ...
        ]
    }
    """
    from app import get_db_connection
    
    data = request.json
    scenario_name = data.get('name')
    scenario_date = data.get('date')
    cargo_data = data.get('cargo_data', [])
    
    if not all([scenario_name, scenario_date, cargo_data]):
        return jsonify({'error': 'Tüm alanları doldurun'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor()
        
        # Senaryo için kargolar oluştur (dummy user_id = 1)
        for cargo_info in cargo_data:
            station_id = cargo_info['station_id']
            cargo_count = cargo_info['cargo_count']
            total_weight = cargo_info['total_weight']
            
            # Her kargo için ortalama ağırlık hesapla
            avg_weight = total_weight / cargo_count if cargo_count > 0 else 0
            
            # Cargo kayıtları oluştur
            for _ in range(cargo_count):
                cursor.execute("""
                    INSERT INTO cargos (user_id, station_id, weight_kg, delivery_date, status)
                    VALUES (1, %s, %s, %s, 'pending')
                """, (station_id, avg_weight, scenario_date))
        
        conn.commit()
        
        return jsonify({
            'message': 'Senaryo başarıyla oluşturuldu',
            'total_cargos': sum(c['cargo_count'] for c in cargo_data)
        }), 201
        
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ============================================================
# ROTA PLANLAMA - ANA FONKSİYON
# ============================================================

@route_bp.route('/api/routes/plan', methods=['POST'])
@admin_required
def plan_routes():
    """
    Belirli bir tarih için rota planlaması yap
    Body: {
        "date": "2025-12-13",
        "problem_type": "unlimited" veya "limited",
        "max_vehicles": 3 (limited için)
    }
    """
    from app import get_db_connection
    
    data = request.json
    target_date = data.get('date')
    problem_type = data.get('problem_type', 'unlimited')
    max_vehicles = data.get('max_vehicles', 3)
    
    if not target_date:
        return jsonify({'error': 'Tarih belirtilmeli'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # 1. O tarih için bekleyen kargoları getir (istasyona göre grupla)
        cursor.execute("""
            SELECT 
                s.station_id,
                s.station_name,
                COUNT(c.cargo_id) as cargo_count,
                SUM(c.weight_kg) as total_weight
            FROM cargos c
            JOIN stations s ON c.station_id = s.station_id
            WHERE c.delivery_date = %s AND c.status = 'pending'
            GROUP BY s.station_id, s.station_name
            HAVING cargo_count > 0
        """, (target_date,))
        
        cargo_groups = cursor.fetchall()
        
        if not cargo_groups:
            return jsonify({'error': 'Bu tarih için kargo bulunamadı'}), 404
        
        # 2. İstasyon objelerini oluştur
        stations = []
        for group in cargo_groups:
            station = Station(
                group['station_id'],
                group['station_name'],
                group['cargo_count'],
                float(group['total_weight'])
            )
            stations.append(station)
        
        # 3. Araçları yükle
        cursor.execute("SELECT * FROM vehicles WHERE is_available = TRUE ORDER BY capacity_kg")
        vehicle_data = cursor.fetchall()
        
        vehicles = []
        for v in vehicle_data[:max_vehicles]:  # Limited problem için max_vehicles kadar
            vehicle = Vehicle(
                v['vehicle_id'],
                v['vehicle_name'],
                float(v['capacity_kg']),
                v['is_rented'],
                float(v['rental_cost'])
            )
            vehicles.append(vehicle)
        
        # Sınırsız problem için gerekirse ekstra araç ekle
        if problem_type == 'unlimited':
            cursor.execute("SELECT param_value FROM system_parameters WHERE param_key = 'rental_cost'")
            rental_cost = float(cursor.fetchone()['param_value'])
            
            cursor.execute("SELECT param_value FROM system_parameters WHERE param_key = 'rental_capacity'")
            rental_capacity = float(cursor.fetchone()['param_value'])
            
            # Toplam ağırlığı hesapla
            total_weight = sum(s.total_weight for s in stations)
            current_capacity = sum(v.capacity for v in vehicles)
            
            # Gerekirse ekstra araç ekle
            if total_weight > current_capacity:
                extra_vehicles_needed = math.ceil((total_weight - current_capacity) / rental_capacity)
                for i in range(extra_vehicles_needed):
                    extra_vehicle = Vehicle(
                        100 + i,  # Geçici ID
                        f'Kiralık Araç {i+1}',
                        rental_capacity,
                        True,
                        rental_cost
                    )
                    vehicles.append(extra_vehicle)
        
        # 4. Mesafe matrisini yükle
        distance_matrix = load_distance_matrix(conn)
        
        # 5. Genetik Algoritma ile optimizasyon
        ga = GeneticAlgorithmVRP(stations, vehicles, distance_matrix, problem_type)
        solution, fitness_history = ga.optimize()
        
        # 6. Sonuçları veritabanına kaydet
        trip_ids = []
        for route in solution.routes:
            if not route.stations:
                continue
            
            # Route_order JSON'a çevir
            route_order = json.dumps([12] + [s.id for s in route.stations] + [12])
            
            # Trip kaydı oluştur
            cursor.execute("""
                INSERT INTO trips 
                (trip_date, vehicle_id, total_weight_kg, total_distance_km, total_cost, route_order, status)
                VALUES (%s, %s, %s, %s, %s, %s, 'planned')
            """, (
                target_date,
                route.vehicle.id,
                route.total_weight,
                route.total_distance,
                route.total_cost,
                route_order
            ))
            
            trip_id = cursor.lastrowid
            trip_ids.append(trip_id)
            
            # Trip_cargos kayıtları (bu istasyonlardaki tüm kargoları ata)
            for pickup_order, station in enumerate(route.stations, 1):
                cursor.execute("""
                    SELECT cargo_id FROM cargos 
                    WHERE station_id = %s AND delivery_date = %s AND status = 'pending'
                """, (station.id, target_date))
                
                cargo_ids = [row['cargo_id'] for row in cursor.fetchall()]
                
                for cargo_id in cargo_ids:
                    cursor.execute("""
                        INSERT INTO trip_cargos (trip_id, cargo_id, pickup_order)
                        VALUES (%s, %s, %s)
                    """, (trip_id, cargo_id, pickup_order))
                    
                    # Kargo durumunu güncelle
                    cursor.execute("""
                        UPDATE cargos SET status = 'assigned' WHERE cargo_id = %s
                    """, (cargo_id,))
        
        conn.commit()
        
        # 7. Sonuç formatla
        result = {
            'date': target_date,
            'problem_type': problem_type,
            'total_stations': len(stations),
            'total_cargo_count': sum(s.cargo_count for s in stations),
            'total_weight': sum(s.total_weight for s in stations),
            'vehicles_used': len([r for r in solution.routes if r.stations]),
            'total_distance': sum(r.total_distance for r in solution.routes if r.stations),
            'total_cost': solution.total_cost,
            'trip_ids': trip_ids,
            'routes': []
        }
        
        for route in solution.routes:
            if route.stations:
                result['routes'].append({
                    'vehicle_id': route.vehicle.id,
                    'vehicle_name': route.vehicle.name,
                    'capacity': route.vehicle.capacity,
                    'total_weight': route.total_weight,
                    'total_distance': route.total_distance,
                    'total_cost': route.total_cost,
                    'stations': [
                        {
                            'station_id': s.id,
                            'station_name': s.name,
                            'cargo_count': s.cargo_count,
                            'total_weight': s.total_weight
                        } for s in route.stations
                    ]
                })
        
        return jsonify(result), 200
        
    except Exception as e:
        conn.rollback()
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ============================================================
# PLANLANAN ROTALARI GÖRÜNTÜLEME
# ============================================================

@route_bp.route('/api/trips', methods=['GET'])
@admin_required
def get_all_trips():
    """Tüm seferleri listele"""
    from app import get_db_connection
    
    trip_date = request.args.get('date')
    status = request.args.get('status')
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        query = """
            SELECT t.*, v.vehicle_name, v.capacity_kg
            FROM trips t
            JOIN vehicles v ON t.vehicle_id = v.vehicle_id
            WHERE 1=1
        """
        params = []
        
        if trip_date:
            query += " AND t.trip_date = %s"
            params.append(trip_date)
        
        if status:
            query += " AND t.status = %s"
            params.append(status)
        
        query += " ORDER BY t.trip_date DESC, t.trip_id"
        
        cursor.execute(query, tuple(params))
        trips = cursor.fetchall()
        
        # Route_order JSON parse et
        for trip in trips:
            trip['route_order'] = json.loads(trip['route_order']) if trip['route_order'] else []
        
        return jsonify(trips), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@route_bp.route('/api/trips/<int:trip_id>', methods=['GET'])
def get_trip_detail(trip_id):
    """Sefer detaylarını getir"""
    from app import get_db_connection
    from flask import session
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # Sefer bilgisi
        cursor.execute("""
            SELECT t.*, v.vehicle_name, v.capacity_kg
            FROM trips t
            JOIN vehicles v ON t.vehicle_id = v.vehicle_id
            WHERE t.trip_id = %s
        """, (trip_id,))
        
        trip = cursor.fetchone()
        if not trip:
            return jsonify({'error': 'Sefer bulunamadı'}), 404
        
        trip['route_order'] = json.loads(trip['route_order']) if trip['route_order'] else []
        
        # Seferdeki kargolar
        cursor.execute("""
            SELECT c.*, tc.pickup_order, s.station_name, u.username, u.full_name
            FROM trip_cargos tc
            JOIN cargos c ON tc.cargo_id = c.cargo_id
            JOIN stations s ON c.station_id = s.station_id
            JOIN users u ON c.user_id = u.user_id
            WHERE tc.trip_id = %s
            ORDER BY tc.pickup_order, c.cargo_id
        """, (trip_id,))
        
        cargos = cursor.fetchall()
        
        # Yetki kontrolü (kullanıcı sadece kendi kargolarını görebilir)
        if session.get('user_type') != 'admin':
            cargos = [c for c in cargos if c['user_id'] == session.get('user_id')]
        
        trip['cargos'] = cargos
        
        return jsonify(trip), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ============================================================
# İSTATİSTİKLER VE RAPORLAR
# ============================================================

@route_bp.route('/api/statistics/summary', methods=['GET'])
@admin_required
def get_statistics_summary():
    """Genel istatistik özeti"""
    from app import get_db_connection
    
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        query_params = []
        date_filter = ""
        
        if start_date and end_date:
            date_filter = " AND trip_date BETWEEN %s AND %s"
            query_params = [start_date, end_date]
        
        # Toplam sefer sayısı ve maliyetler
        cursor.execute(f"""
            SELECT 
                COUNT(*) as total_trips,
                SUM(total_distance_km) as total_distance,
                SUM(total_cost) as total_cost,
                AVG(total_cost) as avg_cost_per_trip
            FROM trips
            WHERE 1=1 {date_filter}
        """, tuple(query_params))
        
        trip_stats = cursor.fetchone()
        
        # Toplam kargo sayısı
        cursor.execute(f"""
            SELECT COUNT(DISTINCT tc.cargo_id) as total_cargos_delivered
            FROM trip_cargos tc
            JOIN trips t ON tc.trip_id = t.trip_id
            WHERE t.status = 'completed' {date_filter}
        """, tuple(query_params))
        
        cargo_stats = cursor.fetchone()
        
        # Araç kullanım istatistikleri
        cursor.execute(f"""
            SELECT 
                v.vehicle_name,
                COUNT(t.trip_id) as trip_count,
                SUM(t.total_distance_km) as total_distance,
                SUM(t.total_cost) as total_cost
            FROM trips t
            JOIN vehicles v ON t.vehicle_id = v.vehicle_id
            WHERE 1=1 {date_filter}
            GROUP BY v.vehicle_id, v.vehicle_name
            ORDER BY trip_count DESC
        """, tuple(query_params))
        
        vehicle_stats = cursor.fetchall()
        
        return jsonify({
            'trip_statistics': trip_stats,
            'cargo_statistics': cargo_stats,
            'vehicle_statistics': vehicle_stats
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ============================================================
# BLUEPRINT'İ APP.PY'YE KAYDET
# ============================================================

# app.py içine eklenecek:
# from route_planning_api import route_bp
# app.register_blueprint(route_bp)

import math  # Import eksikti, eklendi