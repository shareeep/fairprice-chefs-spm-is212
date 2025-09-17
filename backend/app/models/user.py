from pydantic import BaseModel
from typing import List, Optional


class UserContext(BaseModel):
    user_id: str
    email: Optional[str] = None
    role: str = "member"  # admin | owner | member (owner is contextual per project)
    permissions: List[str] = []