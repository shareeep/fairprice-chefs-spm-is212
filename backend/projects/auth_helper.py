"""
Authentication Helper Functions (Projects)

This module provides reusable authentication utilities for the Projects service
to validate Supabase JWTs and enforce role-based access.
It is a simplified copy of backend/auth/auth_helper.py with minor normalizations.
"""

from collections.abc import Iterable
from functools import wraps
from typing import Optional

from flask import jsonify, request
from supabase_auth import get_user_from_token


def get_authenticated_user() -> tuple[Optional[dict], Optional[tuple]]:
    """
    Authenticate and extract user data from the Authorization header (Bearer token).

    Returns:
        (user_dict, None) on success
        (None, (json_response, status_code)) on failure
    """
    auth_header = request.headers.get("Authorization")
    if not auth_header:
        return None, (jsonify({"error": "Authorization header missing"}), 401)

    if not auth_header.startswith("Bearer "):
        return None, (
            jsonify({"error": "Invalid authorization format. Use: Bearer <token>"}),
            401,
        )

    token = auth_header.split(" ", 1)[1].strip()
    if not token:
        return None, (
            jsonify({"error": "Token missing from authorization header"}),
            401,
        )

    user_data = get_user_from_token(token)
    if not user_data:
        return None, (jsonify({"error": "Invalid or expired token"}), 401)

    # Normalize role to lowercase for consistent comparison
    role = user_data.get("role")
    if role is not None:
        user_data["role"] = str(role).lower()

    # Ensure id is a string (Supabase UUID)
    if "id" in user_data and user_data["id"] is not None:
        user_data["id"] = str(user_data["id"])

    return user_data, None


def require_role(required_role: str):
    """
    Decorator to require a specific user role for route access.

    Usage:
        @require_role("hr")
        def handler(user_data):
            ...
    """
    required = str(required_role).lower()

    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            user_data, error = get_authenticated_user()
            if error:
                return error

            user_role = str(user_data.get("role", "")).lower()
            if user_role != required:
                return (
                    jsonify({"error": f"Access denied. Required role: {required}"}),
                    403,
                )

            # Pass user_data to the route
            return f(user_data, *args, **kwargs)

        return decorated_function

    return decorator


def require_any_role(allowed_roles: Iterable[str]):
    """
    Decorator to require any of the specified roles for route access.

    Usage:
        @require_any_role(["hr", "manager"])
        def handler(user_data):
            ...
    """
    allowed = {str(r).lower() for r in allowed_roles}

    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            user_data, error = get_authenticated_user()
            if error:
                return error

            user_role = str(user_data.get("role", "")).lower()
            if user_role not in allowed:
                return (
                    jsonify(
                        {
                            "error": f"Access denied. Required roles: {', '.join(sorted(allowed))}"
                        }
                    ),
                    403,
                )

            # Pass user_data to the route
            return f(user_data, *args, **kwargs)

        return decorated_function

    return decorator
