import os

class Config:
    # Database
    DB_HOST = 'localhost'
    DB_USER = 'root'
    DB_PASSWORD = '20002000ea'  # Kendi şifreni yaz!
    DB_NAME = 'kargo_sistem'
    
    # Flask
    SECRET_KEY = os.urandom(24)
    DEBUG = True
    
    # API
    API_HOST = '0.0.0.0'
    API_PORT = 5000