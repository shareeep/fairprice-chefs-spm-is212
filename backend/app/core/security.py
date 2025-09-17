from fastapi import Depends, HTTPException, Header
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from typing import Optional

from app.models.user import UserContext

auth_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    authorization: Optional[HTTPAuthorizationCredentials] = Depends(auth_scheme),
    x_user_id: Optional[str] = Header(default=None),
    x_user_email: Optional[str] = Header(default=None),
    x_user_role: Optional[str] = Header(default="member"),
) -> UserContext:
    """
    DEV-ONLY AUTH PLACEHOLDER

    Priority:
      1) X-User-Id header (explicit test/dev override)
      2) Authorization: Bearer <user_id> (treat token string as user_id)
      3) Otherwise 401

    This keeps the API usable without tying to Supabase now.
    Swap this out later to verify Supabase JWT and build UserContext from claims.
    """
    user_id: Optional[str] = None
    email: Optional[str] = None
    role: str = x_user_role or "member"

    if x_user_id:
        user_id = x_user_id.strip()
        email = x_user_email
    elif authorization and authorization.scheme.lower() == "bearer":
        # For now, treat raw token as user_id to unblock development
        token = authorization.credentials.strip()
        if token:
            user_id = token
    else:
        raise HTTPException(status_code=401, detail="Authorization required")

    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid authentication context")

    return UserContext(user_id=user_id, email=email, role=role, permissions=[])