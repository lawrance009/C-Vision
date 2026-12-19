"""
Test API Endpoints
Run this script to test all the backend API endpoints.
"""

import requests
import json

BASE_URL = "http://localhost:8000"

def print_section(title):
    print("\n" + "=" * 60)
    print(title)
    print("=" * 60)

def test_health_check():
    """Test health check endpoint"""
    print_section("1. Testing Health Check")
    try:
        response = requests.get(f"{BASE_URL}/")
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        return response.status_code == 200
    except Exception as e:
        print(f"[ERROR] {str(e)}")
        return False

def test_api_health():
    """Test API health endpoint"""
    print_section("2. Testing API Health")
    try:
        response = requests.get(f"{BASE_URL}/api/health")
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        return response.status_code == 200
    except Exception as e:
        print(f"[ERROR] {str(e)}")
        return False

def test_signup():
    """Test user signup"""
    print_section("3. Testing User Signup")
    try:
        signup_data = {
            "email": "test@example.com",
            "password": "testpassword123",
            "full_name": "Test User"
        }
        response = requests.post(
            f"{BASE_URL}/api/auth/signup",
            json=signup_data
        )
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        
        if response.status_code == 201:
            return response.json().get("access_token")
        else:
            print(f"[WARNING] Signup failed: {response.json()}")
            return None
    except Exception as e:
        print(f"[ERROR] {str(e)}")
        return None

def test_login():
    """Test user login"""
    print_section("4. Testing User Login")
    try:
        login_data = {
            "email": "test@example.com",
            "password": "testpassword123"
        }
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json=login_data
        )
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        
        if response.status_code == 200:
            return response.json().get("access_token")
        else:
            print(f"[WARNING] Login failed: {response.json()}")
            return None
    except Exception as e:
        print(f"[ERROR] {str(e)}")
        return None

def test_get_me(token):
    """Test getting current user info"""
    print_section("5. Testing Get Current User (Protected Route)")
    try:
        headers = {
            "Authorization": f"Bearer {token}"
        }
        response = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers=headers
        )
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        return response.status_code == 200
    except Exception as e:
        print(f"[ERROR] {str(e)}")
        return False

def main():
    print("\n" + "=" * 60)
    print("CVision Backend API Test Suite")
    print("=" * 60)
    print(f"\nTesting API at: {BASE_URL}")
    print("\nMake sure the server is running: python main.py")
    
    # Test health checks
    if not test_health_check():
        print("\n[ERROR] Server might not be running!")
        print("Start the server with: python main.py")
        return
    
    test_api_health()
    
    # Test authentication
    token = test_signup()
    
    # If signup failed (user might already exist), try login
    if not token:
        print("\n[INFO] Signup failed, trying login instead...")
        token = test_login()
    
    # Test protected route
    if token:
        test_get_me(token)
    else:
        print("\n[WARNING] Could not get authentication token")
        print("Cannot test protected routes")
    
    print("\n" + "=" * 60)
    print("Test Suite Complete!")
    print("=" * 60)
    print("\nYou can also test the API using:")
    print("1. Swagger UI: http://localhost:8000/docs")
    print("2. ReDoc: http://localhost:8000/redoc")
    print("3. Postman or any API client")

if __name__ == "__main__":
    main()

