"""
Authentication Helper Functions

This module provides reusable authentication utilities for developers to easily
add authentication to their routes and scripts.
"""

from flask import request, jsonify
from .supabase_auth import get_user_from_token


def get_authenticated_user():
    """
    Reusable helper function to authenticate and get user data from request.
    
    This function:
    1. Extracts the JWT token from the Authorization header
    2. Validates the token with Supabase
    3. Returns user data if valid, or error response if invalid
    
    Returns:
        tuple: (user_data, error_response)
        - If successful: (user_dict, None)
        - If failed: (None, flask_response_object)
    
    Usage in your routes:
        user_data, error = get_authenticated_user()
        if error:
            return error
        
        # Use user_data safely
        user_id = user_data['id']
        user_role = user_data['role']
    """
    # Get Authorization header
    auth_header = request.headers.get('Authorization')
    if not auth_header:
        return None, jsonify({'error': 'Authorization header missing'}), 401
    
    # Extract token (format: "Bearer <token>")
    if not auth_header.startswith('Bearer '):
        return None, jsonify({'error': 'Invalid authorization format. Use: Bearer <token>'}), 401
    
    token = auth_header.split(' ')[1]
    if not token:
        return None, jsonify({'error': 'Token missing from authorization header'}), 401
    
    # Validate token and get user data
    user_data = get_user_from_token(token)
    if not user_data:
        return None, jsonify({'error': 'Invalid or expired token'}), 401
    
    return user_data, None


def require_role(required_role):
    """
    Decorator to require specific user role for route access.
    
    Args:
        required_role (str): Required role ('admin', 'hr', 'manager', 'employee')
    
    Usage:
        @app.route('/admin/users')
        @require_role('admin')
        def admin_users():
            # This route only accessible to admin users
            return {'users': [...]}
    """
    def decorator(f):
        def decorated_function(*args, **kwargs):
            user_data, error = get_authenticated_user()
            if error:
                return error
            
            if user_data.get('role') != required_role:
                return jsonify({'error': f'Access denied. Required role: {required_role}'}), 403
            
            # Pass user_data to the route function
            return f(user_data, *args, **kwargs)
        
        decorated_function.__name__ = f.__name__
        return decorated_function
    return decorator


def require_any_role(allowed_roles):
    """
    Decorator to require any of the specified roles for route access.
    
    Args:
        allowed_roles (list): List of allowed roles ['admin', 'hr', 'manager']
    
    Usage:
        @app.route('/management/reports')
        @require_any_role(['admin', 'hr', 'manager'])
        def management_reports():
            return {'reports': [...]}
    """
    def decorator(f):
        def decorated_function(*args, **kwargs):
            user_data, error = get_authenticated_user()
            if error:
                return error
            
            user_role = user_data.get('role')
            if user_role not in allowed_roles:
                return jsonify({'error': f'Access denied. Required roles: {", ".join(allowed_roles)}'}), 403
            
            # Pass user_data to the route function
            return f(user_data, *args, **kwargs)
        
        decorated_function.__name__ = f.__name__
        return decorated_function
    return decorator