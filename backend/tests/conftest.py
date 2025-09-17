import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from asgi_lifespan import LifespanManager

from app.main import create_app


@pytest_asyncio.fixture
async def test_app():
    """
    Create a fresh app instance per test to ensure in-memory repo is reseeded on startup.
    """
    app = create_app()
    async with LifespanManager(app):
        yield app


@pytest_asyncio.fixture
async def client(test_app):
    """
    Async HTTP client bound to the ASGI app.
    """
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c


def make_auth_headers(
    user_id: str,
    email: str | None = None,
    role: str = "member",
) -> dict[str, str]:
    """
    Helper to build DEV auth placeholder headers.
    Priority in app: X-User-Id header is used for identity during tests.
    """
    headers = {"X-User-Id": user_id, "X-User-Role": role}
    if email:
        headers["X-User-Email"] = email
    return headers