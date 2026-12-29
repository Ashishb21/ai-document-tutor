#!/usr/bin/env python3
"""
Quick test script to verify API endpoints are working
"""

import requests
import json

BASE_URL = "http://localhost:8000"

def test_health():
    """Test health endpoint"""
    try:
        response = requests.get(f"{BASE_URL}/api/health")
        print(f"✅ Health check: {response.status_code} - {response.json()}")
        return response.status_code == 200
    except Exception as e:
        print(f"❌ Health check failed: {e}")
        return False

def test_subscription_plans():
    """Test subscription plans endpoint"""
    try:
        response = requests.get(f"{BASE_URL}/api/subscriptions/plans")
        data = response.json()
        print(f"✅ Subscription plans: {response.status_code} - Found {len(data)} plans")
        for plan in data:
            print(f"  - {plan['name']}: ${plan['price_monthly']}/month")
        return response.status_code == 200
    except Exception as e:
        print(f"❌ Subscription plans failed: {e}")
        return False

def test_register_user():
    """Test user registration"""
    try:
        user_data = {
            "email": "test@example.com",
            "full_name": "Test User",
            "password": "testpassword123"
        }
        response = requests.post(f"{BASE_URL}/api/auth/register", json=user_data)
        data = response.json()
        print(f"✅ User registration: {response.status_code} - {data['message']}")
        return response.status_code == 200
    except Exception as e:
        print(f"❌ User registration failed: {e}")
        return False

def test_login_user():
    """Test user login"""
    try:
        login_data = {
            "email": "test@example.com",
            "password": "testpassword123"
        }
        response = requests.post(f"{BASE_URL}/api/auth/login", json=login_data)
        if response.status_code == 200:
            data = response.json()
            print(f"✅ User login: {response.status_code} - Token received")
            return data.get('access_token')
        else:
            print(f"❌ User login failed: {response.status_code} - {response.text}")
            return None
    except Exception as e:
        print(f"❌ User login failed: {e}")
        return None

def test_protected_endpoint(token):
    """Test protected endpoint with token"""
    try:
        headers = {"Authorization": f"Bearer {token}"}
        response = requests.get(f"{BASE_URL}/api/auth/me", headers=headers)
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Protected endpoint: {response.status_code} - User: {data['full_name']}")
            return True
        else:
            print(f"❌ Protected endpoint failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ Protected endpoint failed: {e}")
        return False

def main():
    print("🧪 Testing Backend API Endpoints")
    print("=" * 50)
    
    success_count = 0
    total_tests = 5
    
    # Test 1: Health check
    if test_health():
        success_count += 1
    
    # Test 2: Subscription plans
    if test_subscription_plans():
        success_count += 1
    
    # Test 3: Register user
    if test_register_user():
        success_count += 1
    
    # Test 4: Login user
    token = test_login_user()
    if token:
        success_count += 1
        
        # Test 5: Protected endpoint
        if test_protected_endpoint(token):
            success_count += 1
    
    print("\n" + "=" * 50)
    print(f"Tests passed: {success_count}/{total_tests}")
    
    if success_count == total_tests:
        print("🎉 All API tests passed! Backend is working correctly.")
    else:
        print(f"⚠️ {total_tests - success_count} tests failed. Check the errors above.")

if __name__ == "__main__":
    main()