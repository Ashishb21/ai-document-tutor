#!/usr/bin/env python3
"""
Test script to verify the backend server is working properly
"""

import sys
import importlib.util

def test_imports():
    """Test if all required modules can be imported"""
    print("🔍 Testing imports...")
    
    try:
        # Test core dependencies
        import fastapi
        print("✅ FastAPI imported successfully")
        
        import sqlalchemy
        print("✅ SQLAlchemy imported successfully")
        
        import psycopg2
        print("✅ psycopg2 imported successfully")
        
        import jose
        print("✅ python-jose imported successfully")
        
        import passlib
        print("✅ passlib imported successfully")
        
        # Test local modules
        import database
        print("✅ database module imported successfully")
        
        import models
        print("✅ models module imported successfully")
        
        import schemas
        print("✅ schemas module imported successfully")
        
        import auth
        print("✅ auth module imported successfully")
        
        # Test routers
        from routers import auth as auth_router
        print("✅ auth router imported successfully")
        
        from routers import subscriptions as sub_router
        print("✅ subscriptions router imported successfully")
        
        from routers import credits as credit_router
        print("✅ credits router imported successfully")
        
        print("\n🎉 All imports successful!")
        return True
        
    except ImportError as e:
        print(f"❌ Import error: {e}")
        return False
    except Exception as e:
        print(f"❌ Unexpected error: {e}")
        return False

def test_database_connection():
    """Test database connection"""
    print("\n🔍 Testing database connection...")
    
    try:
        from database import engine, SessionLocal
        from sqlalchemy import text
        
        # Test connection
        with engine.connect() as conn:
            result = conn.execute(text("SELECT 1"))
            print("✅ Database connection successful")
            
        # Test session
        db = SessionLocal()
        db.close()
        print("✅ Database session creation successful")
        
        return True
        
    except Exception as e:
        print(f"❌ Database error: {e}")
        return False

def test_app_creation():
    """Test FastAPI app creation"""
    print("\n🔍 Testing FastAPI app creation...")
    
    try:
        from main import app
        print("✅ FastAPI app created successfully")
        
        # Check routes
        routes = [route.path for route in app.routes]
        print(f"✅ Found {len(routes)} routes")
        
        return True
        
    except Exception as e:
        print(f"❌ App creation error: {e}")
        return False

def main():
    print("🚀 Backend Server Test")
    print("=" * 50)
    
    success = True
    
    success &= test_imports()
    success &= test_database_connection()
    success &= test_app_creation()
    
    print("\n" + "=" * 50)
    if success:
        print("🎉 All tests passed! Backend is ready to run.")
        print("💡 To start the server, run: python main.py")
        print("📖 API docs will be available at: http://localhost:8000/docs")
    else:
        print("❌ Some tests failed. Please check the errors above.")
        sys.exit(1)

if __name__ == "__main__":
    main()