/**
 * Ana Uygulama Dosyası
 * Dosya: src/App.js
 */

import React, { useState, useEffect } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Link,
  useNavigate,
} from 'react-router-dom';
import { authAPI } from './services/api';
import AdminDashboard from './components/admin/Dashboard';
import UserDashboard from './components/user/UserDashboard';
import './App.css';

// ============================================================
// LOGIN COMPONENT
// ============================================================

function Login({ onLogin }) {
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  
  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      const response = await authAPI.login(formData.username, formData.password);
      onLogin(response.user);
      
      // Kullanıcı tipine göre yönlendir
      if (response.user.user_type === 'admin') {
        navigate('/admin');
      } else {
        navigate('/user');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Giriş başarısız');
    } finally {
      setLoading(false);
    }
  }
  
  return (
    <div className="login-container">
      <div className="login-box">
        <div className="login-header">
          <h1>🚚 Kargo İşletme Sistemi</h1>
          <p>Kocaeli Üniversitesi</p>
        </div>
        
        {error && <div className="error-message">{error}</div>}
        
        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label>Kullanıcı Adı</label>
            <input
              type="text"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              placeholder="Kullanıcı adınızı girin"
              required
              autoFocus
            />
          </div>
          
          <div className="form-group">
            <label>Şifre</label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Şifrenizi girin"
              required
            />
          </div>
          
          <button type="submit" disabled={loading} className="btn-login">
            {loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
          </button>
        </form>
        
        <div className="login-footer">
          <p>Hesabınız yok mu? <Link to="/register">Kayıt Ol</Link></p>
        </div>
        
        {/* Demo hesapları */}
        <div className="demo-accounts">
          <p><strong>Demo Hesaplar:</strong></p>
          <p>👨‍💼 Admin: admin / admin123</p>
          <p>👤 Kullanıcı: user1 / user123</p>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// REGISTER COMPONENT
// ============================================================

function Register() {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    email: '',
    full_name: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  
  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      await authAPI.register(formData);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(err.response?.data?.error || 'Kayıt başarısız');
    } finally {
      setLoading(false);
    }
  }
  
  if (success) {
    return (
      <div className="login-container">
        <div className="login-box">
          <div className="success-message">
            ✅ Kayıt başarılı! Giriş sayfasına yönlendiriliyorsunuz...
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="login-container">
      <div className="login-box">
        <div className="login-header">
          <h1>📝 Kayıt Ol</h1>
          <p>Yeni hesap oluştur</p>
        </div>
        
        {error && <div className="error-message">{error}</div>}
        
        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label>Ad Soyad</label>
            <input
              type="text"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              placeholder="Ad ve soyadınız"
              required
            />
          </div>
          
          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="ornek@email.com"
              required
            />
          </div>
          
          <div className="form-group">
            <label>Kullanıcı Adı</label>
            <input
              type="text"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              placeholder="Kullanıcı adı seçin"
              required
            />
          </div>
          
          <div className="form-group">
            <label>Şifre</label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Güçlü bir şifre seçin"
              required
              minLength="6"
            />
          </div>
          
          <button type="submit" disabled={loading} className="btn-login">
            {loading ? 'Kaydediliyor...' : 'Kayıt Ol'}
          </button>
        </form>
        
        <div className="login-footer">
          <p>Zaten hesabınız var mı? <Link to="/login">Giriş Yap</Link></p>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// NAVBAR COMPONENT
// ============================================================

function Navbar({ user, onLogout }) {
  const navigate = useNavigate();
  
  async function handleLogout() {
    try {
      await authAPI.logout();
      onLogout();
      navigate('/login');
    } catch (err) {
      console.error('Çıkış hatası:', err);
    }
  }
  
  return (
    <nav className="navbar">
      <div className="nav-brand">
        <h2>🚚 Kargo Sistemi</h2>
      </div>
      
      <div className="nav-menu">
        {user && (
          <>
            <span className="user-info">
              👤 {user.full_name || user.username}
              {user.user_type === 'admin' && <span className="badge-admin">Admin</span>}
            </span>
            <button onClick={handleLogout} className="btn-logout">
              Çıkış Yap
            </button>
          </>
        )}
      </div>
    </nav>
  );
}

// ============================================================
// PROTECTED ROUTE COMPONENT
// ============================================================

function ProtectedRoute({ children, user, requireAdmin = false }) {
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  if (requireAdmin && user.user_type !== 'admin') {
    return <Navigate to="/user" replace />;
  }
  
  return children;
}

// ============================================================
// MAIN APP COMPONENT
// ============================================================

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    checkAuth();
  }, []);
  
  async function checkAuth() {
    try {
      const userData = await authAPI.getCurrentUser();
      setUser(userData);
    } catch (err) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }
  
  function handleLogin(userData) {
    setUser(userData);
  }
  
  function handleLogout() {
    setUser(null);
  }
  
  if (loading) {
    return (
      <div className="app-loading">
        <div className="spinner"></div>
        <p>Yükleniyor...</p>
      </div>
    );
  }
  
  return (
    <Router>
      <div className="app">
        {user && <Navbar user={user} onLogout={handleLogout} />}
        
        <div className="app-content">
          <Routes>
            <Route path="/login" element={<Login onLogin={handleLogin} />} />
            <Route path="/register" element={<Register />} />
            
            <Route
              path="/admin"
              element={
                <ProtectedRoute user={user} requireAdmin={true}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            
            <Route
              path="/user"
              element={
                <ProtectedRoute user={user}>
                  <UserDashboard />
                </ProtectedRoute>
              }
            />
            
            <Route
              path="/"
              element={
                user ? (
                  user.user_type === 'admin' ? (
                    <Navigate to="/admin" replace />
                  ) : (
                    <Navigate to="/user" replace />
                  )
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App;

// ============================================================
// MAIN CSS (App.css)
// ============================================================

/*
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
    'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue',
    sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  background-color: #f5f6fa;
}

.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-content {
  flex: 1;
}

.app-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100vh;
  color: #2c3e50;
}

.spinner {
  width: 50px;
  height: 50px;
  border: 4px solid #ecf0f1;
  border-top-color: #3498db;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.navbar {
  background-color: #2c3e50;
  color: white;
  padding: 15px 30px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.nav-brand h2 {
  font-size: 24px;
}

.nav-menu {
  display: flex;
  align-items: center;
  gap: 20px;
}

.user-info {
  font-size: 16px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.badge-admin {
  background-color: #e74c3c;
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: bold;
}

.btn-logout {
  background-color: #e74c3c;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 600;
  transition: background-color 0.3s;
}

.btn-logout:hover {
  background-color: #c0392b;
}

.login-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.login-box {
  background: white;
  border-radius: 16px;
  padding: 40px;
  width: 100%;
  max-width: 450px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.3);
}

.login-header {
  text-align: center;
  margin-bottom: 30px;
}

.login-header h1 {
  color: #2c3e50;
  margin-bottom: 10px;
  font-size: 32px;
}

.login-header p {
  color: #7f8c8d;
  font-size: 16px;
}

.login-form .form-group {
  margin-bottom: 20px;
}

.login-form label {
  display: block;
  margin-bottom: 8px;
  font-weight: 600;
  color: #2c3e50;
}

.login-form input {
  width: 100%;
  padding: 14px;
  border: 2px solid #ecf0f1;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 0.3s;
}

.login-form input:focus {
  outline: none;
  border-color: #3498db;
}

.btn-login {
  width: 100%;
  padding: 16px;
  background-color: #3498db;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 18px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s;
  margin-top: 10px;
}

.btn-login:hover {
  background-color: #2980b9;
}

.btn-login:disabled {
  background-color: #bdc3c7;
  cursor: not-allowed;
}

.login-footer {
  text-align: center;
  margin-top: 20px;
  color: #7f8c8d;
}

.login-footer a {
  color: #3498db;
  text-decoration: none;
  font-weight: 600;
}

.login-footer a:hover {
  text-decoration: underline;
}

.demo-accounts {
  margin-top: 20px;
  padding: 15px;
  background-color: #f8f9fa;
  border-radius: 8px;
  font-size: 14px;
  color: #495057;
}

.demo-accounts p {
  margin: 5px 0;
}

.error-message {
  background-color: #fee;
  color: #c33;
  padding: 15px;
  border-radius: 8px;
  margin-bottom: 20px;
  border: 1px solid #fcc;
}

.success-message {
  background-color: #efe;
  color: #3c3;
  padding: 30px;
  border-radius: 8px;
  text-align: center;
  font-size: 18px;
  font-weight: 600;
}
*/