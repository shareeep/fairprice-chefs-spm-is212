"""
Supabase Authentication Module

This module handles all authentication operations with Supabase:
- User login/logout
- User information extraction from JWT tokens
"""

import jwt
import os

# JWT token validation for tokens issued by Supabase

def get_user_from_token(token: str) -> dict:
    """
    Extract user information from JWT token
    
    Args:
        token (str): JWT token
        
    Returns:
        dict: User information if token is valid, None otherwise
    """
    try:
        jwt_secret = os.getenv('SUPABASE_JWT_SECRET')
        
        if not jwt_secret:
            return None
        
        # Decode JWT token
        payload = jwt.decode(
            token,
            jwt_secret,
            algorithms=['HS256'],
            audience='authenticated'
        )
        
        return {
            "id": payload.get('sub'),
            "email": payload.get('email'),
            "role": payload.get('user_role'),
            "username": payload.get('username'),
            "team": payload.get('team'),
            "department": payload.get('department')
        }
        
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None
    except Exception:
        return None