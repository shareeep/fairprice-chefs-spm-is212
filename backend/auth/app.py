from flask import Flask, request, jsonify
from flask_cors import CORS
import os
from supabase import create_client, Client
from config import Config
from auth_helper import get_authenticated_user, require_role

app = Flask(__name__)
app.config.from_object(Config)

# Enable CORS
CORS(app, origins=app.config['CORS_ORIGINS'], supports_credentials=True)

# Initialize Supabase client with service key for backend operations
supabase: Client = create_client(
    app.config['SUPABASE_URL'], 
    app.config['SUPABASE_SERVICE_KEY']  # Use service key instead of anon key
)

@app.route('/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'message': 'Backend is running'})

# Example protected API endpoints using the auth helpers

@app.route('/api/profile', methods=['GET'])
@require_role(['HR', 'Manager', 'Staff'])
def get_user_profile(user_data):
    """Get current user's profile - accessible to all authenticated users"""
    return jsonify({
        'profile': {
            'id': user_data['id'],
            'email': user_data['email'],
            'role': user_data['role'],
            'username': user_data.get('username'),
            'team': user_data.get('team'),
            'department': user_data.get('department'),
            'message': 'This is your profile data'
        }
    })

@app.route('/api/users', methods=['GET'])
@require_role(['HR', 'Manager', 'Staff'])
def get_all_users(user_data):
    """Get all user profiles - accessible to all authenticated users"""
    try:
        # Query user_profiles table to get all users
        response = supabase.table('user_profiles').select(
            'user_id, role, username, team, department'
        ).execute()
        
        if response.data:
            return jsonify({
                'users': response.data,
                'count': len(response.data)
            })
        else:
            return jsonify({
                'users': [],
                'count': 0
            })
            
    except Exception as e:
        return jsonify({'error': f'Failed to fetch users: {str(e)}'}), 500

@app.route('/api/users/<user_id>', methods=['GET'])
@require_role(['HR', 'Manager', 'Staff'])
def get_user(user_data, user_id):
    """Get specific user profile by user_id - accessible to all authenticated users"""
    try:
        # Query user_profile table for specific user
        response = supabase.table('user_profiles').select(
            'user_id, role, username, team, department'
        ).eq('user_id', user_id).execute()
        
        if response.data and len(response.data) > 0:
            return jsonify({
                'user': response.data[0]
            })
        else:
            return jsonify({'error': 'User not found'}), 404
            
    except Exception as e:
        return jsonify({'error': f'Failed to fetch user: {str(e)}'}), 500

if __name__ == '__main__':
    # Validate configuration on startup
    try:
        Config.validate_config()
        print("✅ Configuration validated successfully")
    except ValueError as e:
        print(f"❌ Configuration error: {e}")
        print("Please check your .env file and ensure all required variables are set")
        exit(1)
    
    # Use port 5001 for auth service to avoid conflicts
    port = int(os.environ.get('AUTH_PORT', 5001))
    app.run(host='0.0.0.0', port=port, debug=True)