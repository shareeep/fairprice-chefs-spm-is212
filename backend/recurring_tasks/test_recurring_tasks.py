"""
Test script for recurring tasks functionality
"""
import requests
import json
import time

# Base URL for the tasks service
BASE_URL = "http://localhost:5702"

def test_recurring_task():
    """Test the recurring task functionality"""
    print("🧪 Testing recurring tasks functionality...")
    
    # 1. Create a recurring task
    print("\n1️⃣ Creating a recurring task...")
    task_data = {
        "creatorId": "test_user_1",
        "ownerId": "test_user_1",
        "title": "Daily Standup",
        "description": "Attend daily standup meeting",
        "priority": "high",
        "assigned_users": ["test_user_1"],
        "tags": ["meeting", "daily"],
        "project": "test_project_1",
        "due_date": "2025-10-10T09:00:00Z",
        "is_recurring": True,
        "recurrence_interval_days": 1
    }
    
    try:
        response = requests.post(f"{BASE_URL}/add_task", json=task_data)
        if response.status_code == 200:
            result = response.json()
            task_id = result["inserted_id"]
            print(f"✅ Task created successfully with ID: {task_id}")
        else:
            print(f"❌ Failed to create task: {response.status_code} - {response.text}")
            return
    except Exception as e:
        print(f"❌ Error creating task: {str(e)}")
        return
    
    # 2. Mark the task as done
    print("\n2️⃣ Marking the task as done...")
    update_data = {
        "taskId": task_id,
        "status": "done"
    }
    
    try:
        response = requests.put(f"{BASE_URL}/update_task_status", json=update_data)
        if response.status_code == 200:
            print("✅ Task marked as done successfully")
        else:
            print(f"❌ Failed to update task status: {response.status_code} - {response.text}")
            return
    except Exception as e:
        print(f"❌ Error updating task status: {str(e)}")
        return
    
    # 3. Wait a moment for the new task to be created
    print("\n3️⃣ Waiting for new recurring task to be created...")
    time.sleep(2)
    
    # 4. Get all tasks for the user and check if a new one was created
    print("\n4️⃣ Checking for new recurring task...")
    try:
        response = requests.get(f"{BASE_URL}/get_tasks/test_user_1")
        if response.status_code == 200:
            tasks = response.json()
            # Filter for tasks with the same title
            recurring_tasks = [task for task in tasks if task["title"] == "Daily Standup"]
            print(f"📊 Found {len(recurring_tasks)} recurring tasks")
            
            if len(recurring_tasks) >= 2:
                # Find the new task (the one that isn't the original)
                new_task = None
                for task in recurring_tasks:
                    if task["taskId"] != task_id:
                        new_task = task
                        break
                
                if new_task:
                    print("✅ New recurring task created successfully!")
                    print(f"   New Task ID: {new_task['taskId']}")
                    print(f"   Status: {new_task['status']}")
                    print(f"   Due Date: {new_task['due_date']}")
                    print(f"   Recurring Series ID: {new_task.get('recurring_series_id', 'N/A')}")
                    print(f"   Recurring Parent ID: {new_task.get('recurring_parent_id', 'N/A')}")
                else:
                    print("⚠️ No new task found, but multiple tasks with same title exist")
            else:
                print("⚠️ No new recurring task was created (this might be expected if the feature is disabled)")
        else:
            print(f"❌ Failed to get tasks: {response.status_code} - {response.text}")
    except Exception as e:
        print(f"❌ Error getting tasks: {str(e)}")

def test_non_recurring_task():
    """Test that non-recurring tasks work as before"""
    print("\n\n🧪 Testing non-recurring tasks (should work as before)...")
    
    # Create a non-recurring task
    task_data = {
        "creatorId": "test_user_2",
        "ownerId": "test_user_2",
        "title": "One-time Task",
        "description": "This is a one-time task",
        "priority": "medium",
        "assigned_users": ["test_user_2"],
        "tags": ["test"],
        "project": "test_project_2",
        "due_date": "2025-10-15T10:00:00Z",
        "is_recurring": False
    }
    
    try:
        response = requests.post(f"{BASE_URL}/add_task", json=task_data)
        if response.status_code == 200:
            result = response.json()
            task_id = result["inserted_id"]
            print(f"✅ Non-recurring task created successfully with ID: {task_id}")
        else:
            print(f"❌ Failed to create non-recurring task: {response.status_code} - {response.text}")
            return
    except Exception as e:
        print(f"❌ Error creating non-recurring task: {str(e)}")
        return

if __name__ == "__main__":
    print("🚀 Starting recurring tasks tests...")
    test_recurring_task()
    test_non_recurring_task()
    print("\n🏁 Tests completed!")