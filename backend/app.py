"""
Kargo İşletme Sistemi - Flask Backend
Ana Uygulama Dosyası: app.py
"""

from flask import Flask, request, jsonify, session
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
import mysql.connector
from mysql.connector import Error
from datetime import datetime, timedelta
import json
from functools import wraps

app = Flask(__name__)
app.secret_key = 'your-secret-key-change-this-in-production'
CORS(app, supports_credentials=True)

# ============================================================
# VERİTABANI BAĞLANTISI
# ============================================================

DB_CONFIG = {
    'host': 'localhost',
    'database': 'kargo_sistem',
    'user': 'root',
    'password': '20002000ea'
}

def get_db_connection():
    """Veritabanı bağlantısı oluştur"""
    try:
        connection = mysql.connector.connect(**DB_CONFIG)
        return connection
    except Error as e:
        print(f"Veritabanı bağlantı hatası: {e}")
        return None

# ============================================================
# AUTHENTICATION DECORATOR
# ============================================================

def login_required(f):
    """Giriş kontrolü decorator'ı"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Giriş yapmanız gerekiyor'}), 401
        return f(*args, **kwargs)
    return decorated_function

def admin_required(f):
    """Admin kontrolü decorator'ı"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Giriş yapmanız gerekiyor'}), 401
        if session.get('user_type') != 'admin':
            return jsonify({'error': 'Bu işlem için yetkiniz yok'}), 403
        return f(*args, **kwargs)
    return decorated_function

# ============================================================
# AUTHENTICATION API
# ============================================================

@app.route('/api/register', methods=['POST'])
def register():
    """Yeni kullanıcı kaydı"""
    data = request.json
    username = data.get('username')
    password = data.get('password')
    email = data.get('email')
    full_name = data.get('full_name')
    
    if not all([username, password, email]):
        return jsonify({'error': 'Tüm alanları doldurun'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor()
        password_hash = generate_password_hash(password)
        
        cursor.execute(
            "INSERT INTO users (username, password_hash, email, full_name, user_type) VALUES (%s, %s, %s, %s, 'customer')",
            (username, password_hash, email, full_name)
        )
        conn.commit()
        
        return jsonify({'message': 'Kayıt başarılı', 'user_id': cursor.lastrowid}), 201
        
    except Error as e:
        if 'Duplicate entry' in str(e):
            return jsonify({'error': 'Bu kullanıcı adı veya email zaten kullanılıyor'}), 400
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/login', methods=['POST'])
def login():
    """Kullanıcı girişi"""
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    if not all([username, password]):
        return jsonify({'error': 'Kullanıcı adı ve şifre gerekli'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT user_id, username, password_hash, email, full_name, user_type FROM users WHERE username = %s",
            (username,)
        )
        user = cursor.fetchone()
        
        if user and check_password_hash(user['password_hash'], password):
            session['user_id'] = user['user_id']
            session['username'] = user['username']
            session['user_type'] = user['user_type']
            
            return jsonify({
                'message': 'Giriş başarılı',
                'user': {
                    'user_id': user['user_id'],
                    'username': user['username'],
                    'email': user['email'],
                    'full_name': user['full_name'],
                    'user_type': user['user_type']
                }
            }), 200
        else:
            return jsonify({'error': 'Kullanıcı adı veya şifre hatalı'}), 401
            
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/logout', methods=['POST'])
def logout():
    """Çıkış yap"""
    session.clear()
    return jsonify({'message': 'Çıkış başarılı'}), 200

@app.route('/api/me', methods=['GET'])
@login_required
def get_current_user():
    """Mevcut kullanıcı bilgilerini getir"""
    return jsonify({
        'user_id': session.get('user_id'),
        'username': session.get('username'),
        'user_type': session.get('user_type')
    }), 200

# ============================================================
# STATION (İSTASYON) API
# ============================================================

@app.route('/api/stations', methods=['GET'])
def get_stations():
    """Tüm istasyonları getir"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM stations WHERE is_active = TRUE ORDER BY station_name")
        stations = cursor.fetchall()
        return jsonify(stations), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/stations/<int:station_id>', methods=['GET'])
def get_station(station_id):
    """Belirli bir istasyonu getir"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM stations WHERE station_id = %s", (station_id,))
        station = cursor.fetchone()
        
        if station:
            return jsonify(station), 200
        return jsonify({'error': 'İstasyon bulunamadı'}), 404
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/stations', methods=['POST'])
@admin_required
def add_station():
    """Yeni istasyon ekle (Sadece admin)"""
    data = request.json
    station_name = data.get('station_name')
    latitude = data.get('latitude')
    longitude = data.get('longitude')
    
    if not all([station_name, latitude, longitude]):
        return jsonify({'error': 'Tüm alanları doldurun'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO stations (station_name, latitude, longitude) VALUES (%s, %s, %s)",
            (station_name, latitude, longitude)
        )
        conn.commit()
        
        return jsonify({
            'message': 'İstasyon başarıyla eklendi',
            'station_id': cursor.lastrowid
        }), 201
    except Error as e:
        if 'Duplicate entry' in str(e):
            return jsonify({'error': 'Bu istasyon zaten mevcut'}), 400
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/stations/<int:station_id>', methods=['PUT'])
@admin_required
def update_station(station_id):
    """İstasyon güncelle (Sadece admin)"""
    data = request.json
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor()
        
        # Güncelleme SQL'i oluştur
        update_fields = []
        params = []
        
        if 'station_name' in data:
            update_fields.append("station_name = %s")
            params.append(data['station_name'])
        if 'latitude' in data:
            update_fields.append("latitude = %s")
            params.append(data['latitude'])
        if 'longitude' in data:
            update_fields.append("longitude = %s")
            params.append(data['longitude'])
        if 'is_active' in data:
            update_fields.append("is_active = %s")
            params.append(data['is_active'])
        
        if not update_fields:
            return jsonify({'error': 'Güncellenecek alan yok'}), 400
        
        params.append(station_id)
        sql = f"UPDATE stations SET {', '.join(update_fields)} WHERE station_id = %s"
        
        cursor.execute(sql, tuple(params))
        conn.commit()
        
        if cursor.rowcount == 0:
            return jsonify({'error': 'İstasyon bulunamadı'}), 404
        
        return jsonify({'message': 'İstasyon güncellendi'}), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/stations/<int:station_id>', methods=['DELETE'])
@admin_required
def delete_station(station_id):
    """İstasyon sil (Sadece admin - soft delete)"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor()
        cursor.execute("UPDATE stations SET is_active = FALSE WHERE station_id = %s", (station_id,))
        conn.commit()
        
        if cursor.rowcount == 0:
            return jsonify({'error': 'İstasyon bulunamadı'}), 404
        
        return jsonify({'message': 'İstasyon devre dışı bırakıldı'}), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ============================================================
# CARGO (KARGO) API
# ============================================================

@app.route('/api/cargos', methods=['POST'])
@login_required
def create_cargo():
    """Yeni kargo oluştur"""
    data = request.json
    station_id = data.get('station_id')
    weight_kg = data.get('weight_kg')
    delivery_date = data.get('delivery_date')  # YYYY-MM-DD formatında
    
    if not all([station_id, weight_kg]):
        return jsonify({'error': 'İstasyon ve ağırlık bilgisi gerekli'}), 400
    
    # Ağırlık kontrolü
    try:
        weight_kg = float(weight_kg)
        if weight_kg <= 0:
            return jsonify({'error': 'Ağırlık 0\'dan büyük olmalı'}), 400
    except ValueError:
        return jsonify({'error': 'Geçersiz ağırlık değeri'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor()
        
        # İstasyon kontrolü
        cursor.execute("SELECT station_id FROM stations WHERE station_id = %s AND is_active = TRUE", (station_id,))
        if not cursor.fetchone():
            return jsonify({'error': 'Geçersiz istasyon'}), 400
        
        # Kargo oluştur
        cursor.execute(
            """INSERT INTO cargos (user_id, station_id, weight_kg, delivery_date, status) 
               VALUES (%s, %s, %s, %s, 'pending')""",
            (session['user_id'], station_id, weight_kg, delivery_date)
        )
        conn.commit()
        
        return jsonify({
            'message': 'Kargo başarıyla oluşturuldu',
            'cargo_id': cursor.lastrowid
        }), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/cargos/my', methods=['GET'])
@login_required
def get_my_cargos():
    """Kullanıcının kargolarını getir"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT c.*, s.station_name, s.latitude, s.longitude
            FROM cargos c
            JOIN stations s ON c.station_id = s.station_id
            WHERE c.user_id = %s
            ORDER BY c.created_at DESC
        """, (session['user_id'],))
        cargos = cursor.fetchall()
        return jsonify(cargos), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/cargos/<int:cargo_id>/route', methods=['GET'])
@login_required
def get_cargo_route(cargo_id):
    """Kargonun rota bilgisini getir"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # Kargoyu ve trip bilgisini getir
        cursor.execute("""
            SELECT c.*, t.route_order, t.total_distance_km, t.total_cost, v.vehicle_name
            FROM cargos c
            LEFT JOIN trip_cargos tc ON c.cargo_id = tc.cargo_id
            LEFT JOIN trips t ON tc.trip_id = t.trip_id
            LEFT JOIN vehicles v ON t.vehicle_id = v.vehicle_id
            WHERE c.cargo_id = %s
        """, (cargo_id,))
        cargo = cursor.fetchone()
        
        if not cargo:
            return jsonify({'error': 'Kargo bulunamadı'}), 404
        
        # Yetki kontrolü (kendi kargosu veya admin)
        if cargo['user_id'] != session['user_id'] and session.get('user_type') != 'admin':
            return jsonify({'error': 'Bu kargoya erişim yetkiniz yok'}), 403
        
        return jsonify(cargo), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ============================================================
# SYSTEM PARAMETERS API
# ============================================================

@app.route('/api/parameters', methods=['GET'])
@admin_required
def get_parameters():
    """Sistem parametrelerini getir"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM system_parameters")
        params = cursor.fetchall()
        
        # Dictionary formatına çevir
        params_dict = {p['param_key']: p['param_value'] for p in params}
        return jsonify(params_dict), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/parameters/<param_key>', methods=['PUT'])
@admin_required
def update_parameter(param_key):
    """Sistem parametresi güncelle"""
    data = request.json
    param_value = data.get('param_value')
    
    if param_value is None:
        return jsonify({'error': 'param_value gerekli'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Veritabanı bağlantı hatası'}), 500
    
    try:
        cursor = conn.cursor()
        cursor.execute(
            "UPDATE system_parameters SET param_value = %s WHERE param_key = %s",
            (str(param_value), param_key)
        )
        conn.commit()
        
        if cursor.rowcount == 0:
            return jsonify({'error': 'Parametre bulunamadı'}), 404
        
        return jsonify({'message': 'Parametre güncellendi'}), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ============================================================
# HEALTH CHECK
# ============================================================

@app.route('/api/health', methods=['GET'])
def health_check():
    """API sağlık kontrolü"""
    conn = get_db_connection()
    db_status = 'connected' if conn else 'disconnected'
    if conn:
        conn.close()
    
    return jsonify({
        'status': 'running',
        'database': db_status,
        'timestamp': datetime.now().isoformat()
    }), 200
@app.route("/")
def index():
    return {"ok": True, "hint": "API için /api/health aç"}

# ============================================================
# ANA ÇALIŞTIRMA
# ============================================================

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)