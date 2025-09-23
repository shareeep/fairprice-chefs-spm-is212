from flask import Flask, request, jsonify
from flask_cors import CORS
import os
from config import Config
from auth_helper import get_authenticated_user, require_role, require_any_role

app = Flask(__name__)
app.config.from_object(Config)

# Enable CORS
CORS(app, origins=app.config['CORS_ORIGINS'], supports_credentials=True)

@app.route('/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'message': 'Backend is running'})

# Example protected API endpoints using the auth helpers

@app.route('/api/profile', methods=['GET'])
@require_any_role(['HR', 'Manager', 'Staff'])
def get_user_profile(user_data):
    """Get current user's profile - accessible to all authenticated users"""
    return jsonify({
        'profile': {
            'id': user_data['id'],
            'email': user_data['email'],
            'role': user_data['role'],
            'message': 'This is your profile data'
        }
    })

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