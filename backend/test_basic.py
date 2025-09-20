#!/usr/bin/env python3
"""
Basic test script to verify the Flask application can start and basic functionality works.
Run this with: python test_basic.py
"""

import requests
import time
import json
from datetime import datetime

def test_health_endpoint():
    """Test the health endpoint"""
    try:
        response = requests.get("http://localhost:5000/health")
        if response.status_code == 200:
            data = response.json()
            print("✅ Health check passed")
            print(f"   Status: {data.get('status')}")
            print(f"   Service: {data.get('service')}")
            return True
        else:
            print(f"❌ Health check failed: {response.status_code}")
            return False
    except requests.exceptions.ConnectionError:
        print("❌ Cannot connect to server. Is it running?")
        return False

def test_create_project():
    """Test creating a project as a manager"""
    headers = {
        "Content-Type": "application/json",
        "X-User-Id": "20001",
        "X-User-Role": "manager"
    }

    project_data = {
        "name": "Test Project",
        "description": "A test project for verification",
        "status": "active",
        "members": [
            {
                "user_id": 10001,
                "user_name": "Test User",
                "role": "staff"
            }
        ]
    }

    try:
        response = requests.post(
            "http://localhost:5000/api/projects",
            headers=headers,
            data=json.dumps(project_data)
        )

        if response.status_code == 201:
            data = response.json()
            print("✅ Project creation passed")
            print(f"   Project ID: {data['data']['project_id']}")
            return data['data']['project_id']
        else:
            print(f"❌ Project creation failed: {response.status_code}")
            print(f"   Response: {response.text}")
            return None
    except Exception as e:
        print(f"❌ Project creation error: {e}")
        return None

def test_list_projects():
    """Test listing projects as staff"""
    headers = {
        "X-User-Id": "10001",
        "X-User-Role": "staff"
    }

    try:
        response = requests.get("http://localhost:5000/api/projects", headers=headers)

        if response.status_code == 200:
            data = response.json()
            print("✅ List projects passed")
            print(f"   Found {len(data['data']['projects'])} projects")
            return True
        else:
            print(f"❌ List projects failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ List projects error: {e}")
        return False

def main():
    """Run all basic tests"""
    print("🧪 Running basic functionality tests...")
    print("=" * 50)

    # Wait a moment for services to be ready
    print("⏳ Waiting for services to be ready...")
    time.sleep(3)

    # Test 1: Health check
    print("\n1. Testing health endpoint...")
    health_ok = test_health_endpoint()

    if not health_ok:
        print("\n❌ Basic tests failed - server not responding")
        return

    # Test 2: Create project
    print("\n2. Testing project creation...")
    project_id = test_create_project()

    # Test 3: List projects
    print("\n3. Testing project listing...")
    list_ok = test_list_projects()

    print("\n" + "=" * 50)
    if health_ok and project_id and list_ok:
        print("🎉 All basic tests passed!")
        print(f"   Created test project: {project_id}")
        print("\n📝 Next steps:")
        print("   - Run full test suite: pytest")
        print("   - View API docs: http://localhost:5000/api/docs")
        print("   - Check logs: docker-compose logs -f")
    else:
        print("⚠️  Some tests failed - check the logs above")

if __name__ == "__main__":
    main()