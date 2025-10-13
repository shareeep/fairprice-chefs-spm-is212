"""
Supabase Authentication Module (Projects)

This module handles extracting user information from Supabase-issued JWT tokens.

Minimal change: prefer the shared decoder from backend/auth when available
(Docker mounts ./auth to /app/shared/auth), and gracefully fall back to the
local implementation for standalone/local dev.
"""

import os

import jwt


# Try to import the shared auth decoder provided by the auth service.
# This keeps claim parsing consistent across services when running in Docker.
try:
    from shared.auth.supabase_auth import (  # type: ignore
        get_user_from_token as _shared_get_user_from_token,
    )

    _SHARED_AVAILABLE = True
except Exception:
    _SHARED_AVAILABLE = False


def _local_get_user_from_token(token: str) -> dict | None:
    """
    Local decoder used as a fallback when the shared module is not available.
    Returns only the core fields used by Projects.
    """
    try:
        jwt_secret = os.getenv("SUPABASE_JWT_SECRET")
        if not jwt_secret:
            return None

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


def get_user_from_token(token: str) -> dict | None:
    """
    Extract user information from a Supabase-issued JWT token.

    Behavior:
    - If the shared decoder is available (Docker), use it to benefit from
      centralized claim parsing (id, email, role, username, team, department).
    - Otherwise, fall back to the local minimal decoder (id/email/role only).
    """
    if _SHARED_AVAILABLE:
        try:
            return _shared_get_user_from_token(token)  # may include extended claims
        except Exception:
            # Fall through to local decoder on any runtime error
            pass

    return _local_get_user_from_token(token)
