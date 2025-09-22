from __future__ import annotations

from functools import wraps
from typing import Callable, Iterable

from flask import Flask, abort, g, request

from config import get_settings


def auth_middleware(app: Flask) -> None:
    """
    Simple header-based auth shim for development and testing.
    Expects:
      - X-User-Id: <numeric user id>
      - X-User-Role: staff | manager | hr
    Skips auth for /health.
    """
    settings = get_settings()
    allowed_roles = {settings.role_staff, settings.role_manager, settings.role_hr}

    @app.before_request
    def _load_user():
        # Allow health checks without auth
        if request.path == "/health":
            g.current_user = None
            return

        user_id_h = request.headers.get("X-User-Id")
        role_h = request.headers.get("X-User-Role")

        if not user_id_h or not user_id_h.isdigit() or not role_h:
            abort(401)  # Unauthorized

        role = role_h.strip().lower()
        if role not in allowed_roles:
            abort(401)

        g.current_user = {"user_id": int(user_id_h), "role": role}


def current_user() -> dict:
    """
    Returns the current authenticated user as a dict:
    { 'user_id': int, 'role': 'staff'|'manager'|'hr' }
    """
    user = getattr(g, "current_user", None)
    if user is None:
        abort(401)
    return user


def require_roles(roles: Iterable[str]) -> Callable:
    """
    Decorator to enforce that the current user has one of the required roles.
    Usage:
      @require_roles({settings.role_manager, settings.role_hr})
      def handler(): ...
    """
    roles_set = set(roles)

    def decorator(fn: Callable) -> Callable:
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = current_user()
            if user.get("role") not in roles_set:
                abort(403)
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def is_hr(user: dict) -> bool:
    return user.get("role") == get_settings().role_hr


def is_manager(user: dict) -> bool:
    return user.get("role") == get_settings().role_manager