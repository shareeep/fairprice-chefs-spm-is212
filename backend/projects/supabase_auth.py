"""
Supabase Authentication Module (Projects)

This module handles extracting user information from Supabase-issued JWT tokens.
Copied from backend/auth/supabase_auth.py with no behavior changes.
"""

import jwt
import os


def get_user_from_token(token: str) -> dict | None:
    """
    Extract user information from JWT token

    Args:
        token (str): JWT token

    Returns:
        dict | None: User information if token is valid, None otherwise
    """
    try:
        jwt_secret = os.getenv("SUPABASE_JWT_SECRET")

        if not jwt_secret:
            return None

        # Decode JWT token
        payload = jwt.decode(
            token,
            jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
        )

        return {
            "id": payload.get("sub"),
            "email": payload.get("email"),
            "role": payload.get("user_role"),
        }

    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None
    except Exception:
        return None