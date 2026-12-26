"""
Tests for multi-user authentication (F2) and per-account monitor isolation (F3).

Covers:
- Registration with valid email/password returning immediate Bearer JWT + user id/email.
- Case-insensitive duplicate email rejection with HTTP 409.
- Login happy path returning JWT whose `sub` matches the user's id.
- Identical byte-for-byte HTTP 401 response for wrong password vs unknown email.
- IP-based rate limiting on POST /auth/register and POST /auth/login.
- Missing, invalid, and expired Bearer tokens rejected on every /monitors route.
- Cross-user monitor isolation (list, get, patch, put, delete, results, check -> 404).
- Per-user max_monitors cap (user A hitting cap does not block user B).
- Alembic migration backfill against a DB with pre-existing monitor rows.
"""

from datetime import UTC, datetime, timedelta
from pathlib import Path

import jwt
import pytest
from alembic import command
from alembic.config import Config
from app.db import get_sync_db, sync_engine
from app.models import Monitor
from fastapi.testclient import TestClient
from sqlalchemy import inspect, text


def _register_and_headers(
    client: TestClient,
    email: str,
    password: str = "securepass123",  # noqa: S107
) -> tuple[int, dict[str, str]]:
    """Helper to register a user and return (user_id, Authorization header dict)."""
    resp = client.post("/auth/register", json={"email": email, "password": password})
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return data["id"], {"Authorization": f"Bearer {data['access_token']}"}


def test_register_returns_usable_token_and_user_info(client: TestClient) -> None:
    """POST /auth/register creates account, normalizes email, and returns usable Bearer token."""
    resp = client.post(
        "/auth/register",
        json={"email": "Alice@Example.COM", "password": "strongpassword1"},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["email"] == "alice@example.com"
    assert isinstance(data["id"], int)
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 3600
    assert isinstance(data["access_token"], str) and len(data["access_token"]) > 20

    # Returned token immediately works on /monitors/
    me_resp = client.get(
        "/monitors/",
        headers={"Authorization": f"Bearer {data['access_token']}"},
    )
    assert me_resp.status_code == 200
    assert me_resp.json() == []


def test_register_duplicate_email_case_insensitive_returns_409(client: TestClient) -> None:
    """Registering the same email twice (even with different casing) returns 409."""
    first = client.post(
        "/auth/register", json={"email": "bob@example.com", "password": "password123"}
    )
    assert first.status_code == 201

    second = client.post(
        "/auth/register", json={"email": "BOB@Example.com", "password": "otherpassword1"}
    )
    assert second.status_code == 409
    assert second.json() == {"detail": "an account with this email already exists"}


def test_register_validation_errors(client: TestClient) -> None:
    """Invalid email or password shorter than 8 characters returns 422."""
    bad_email = client.post(
        "/auth/register", json={"email": "not-an-email", "password": "password123"}
    )
    assert bad_email.status_code == 422

    short_pw = client.post(
        "/auth/register", json={"email": "short@example.com", "password": "short"}
    )
    assert short_pw.status_code == 422


def test_login_success_returns_token_matching_user_id(client: TestClient) -> None:
    """POST /auth/login returns JWT whose subject matches the specific user id."""
    from app.config import get_settings

    user_id, _ = _register_and_headers(client, "carol@example.com", "carolpass123")

    login_resp = client.post(
        "/auth/login",
        json={"email": "Carol@Example.com", "password": "carolpass123"},
    )
    assert login_resp.status_code == 200
    data = login_resp.json()
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 3600

    settings = get_settings()
    claims = jwt.decode(
        data["access_token"],
        settings.jwt_secret_key.get_secret_value(),
        algorithms=[settings.jwt_algorithm],
    )
    assert claims["sub"] == str(user_id)


def test_login_wrong_password_and_unknown_email_identical_401(client: TestClient) -> None:
    """Wrong password and unknown email return byte-for-byte identical 401 bodies."""
    _register_and_headers(client, "dave@example.com", "correctpass123")

    wrong_pw = client.post(
        "/auth/login",
        json={"email": "dave@example.com", "password": "wrongpassword"},
    )
    unknown = client.post(
        "/auth/login",
        json={"email": "nobody@example.com", "password": "wrongpassword"},
    )

    assert wrong_pw.status_code == 401
    assert unknown.status_code == 401
    assert wrong_pw.content == unknown.content
    assert wrong_pw.json() == {"detail": "invalid email or password"}


def test_register_rate_limited_by_ip(client: TestClient) -> None:
    """POST /auth/register enforces IP-based hourly rate limit."""
    import app.main
    from app.config import get_settings
    from app.ratelimit import InMemoryRateLimiter, get_rate_limiter

    limiter = InMemoryRateLimiter()
    app.main.app.dependency_overrides[get_rate_limiter] = lambda: limiter

    limit = get_settings().rate_limit_register_per_hour
    for i in range(limit):
        resp = client.post(
            "/auth/register",
            json={"email": f"rl{i}@example.com", "password": "password123"},
        )
        assert resp.status_code == 201

    blocked = client.post(
        "/auth/register",
        json={"email": "rl-over@example.com", "password": "password123"},
    )
    assert blocked.status_code == 429
    assert "retry-after" in blocked.headers


def test_login_rate_limited_by_ip(client: TestClient) -> None:
    """POST /auth/login enforces IP-based hourly rate limit."""
    import app.main
    from app.config import get_settings
    from app.ratelimit import InMemoryRateLimiter, get_rate_limiter

    limiter = InMemoryRateLimiter()
    app.main.app.dependency_overrides[get_rate_limiter] = lambda: limiter

    _register_and_headers(client, "loginrl@example.com", "password123")
    limit = get_settings().rate_limit_login_per_hour

    for _ in range(limit):
        resp = client.post(
            "/auth/login",
            json={"email": "loginrl@example.com", "password": "wrongpassword"},
        )
        assert resp.status_code == 401

    blocked = client.post(
        "/auth/login",
        json={"email": "loginrl@example.com", "password": "wrongpassword"},
    )
    assert blocked.status_code == 429
    assert "retry-after" in blocked.headers


@pytest.mark.parametrize(
    ("method", "path", "json_body"),
    [
        ("GET", "/monitors/", None),
        ("POST", "/monitors/", {"name": "X", "url": "https://example.com"}),
        ("GET", "/monitors/1", None),
        ("PATCH", "/monitors/1", {"name": "Y"}),
        ("PUT", "/monitors/1", {"name": "Y"}),
        ("DELETE", "/monitors/1", None),
        ("GET", "/monitors/1/results", None),
        ("POST", "/monitors/1/check", None),
    ],
)
def test_monitor_routes_reject_missing_invalid_and_expired_tokens(
    client: TestClient,
    method: str,
    path: str,
    json_body: dict | None,
) -> None:
    """Every /monitors route rejects missing, garbage, and expired Bearer tokens with 401."""
    from app.config import get_settings

    settings = get_settings()
    expired_token = jwt.encode(
        {
            "sub": "1",
            "iat": datetime.now(UTC) - timedelta(hours=2),
            "exp": datetime.now(UTC) - timedelta(hours=1),
        },
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )

    for headers in [
        {},
        {"Authorization": "Bearer not-a-real-jwt"},
        {"Authorization": f"Bearer {expired_token}"},
    ]:
        resp = client.request(method, path, headers=headers, json=json_body)
        assert resp.status_code == 401, (
            f"{method} {path} with {headers} returned {resp.status_code}"
        )


def test_cross_user_monitor_isolation(client: TestClient) -> None:
    """User B cannot see, read, edit, delete, check, or view results of User A's monitor (404)."""
    _, headers_a = _register_and_headers(client, "usera@example.com")
    _, headers_b = _register_and_headers(client, "userb@example.com")

    # Brand new account starts empty
    assert client.get("/monitors/", headers=headers_b).json() == []

    # User A creates a monitor
    create_resp = client.post(
        "/monitors/",
        headers=headers_a,
        json={"name": "Alice Secret API", "url": "https://alice.example.com"},
    )
    assert create_resp.status_code == 201
    mid = create_resp.json()["id"]

    # User B list stays empty
    assert client.get("/monitors/", headers=headers_b).json() == []

    # User B gets 404 on every single monitor route (never 403)
    assert client.get(f"/monitors/{mid}", headers=headers_b).status_code == 404
    assert (
        client.patch(f"/monitors/{mid}", headers=headers_b, json={"name": "Hacked"}).status_code
        == 404
    )
    assert (
        client.put(f"/monitors/{mid}", headers=headers_b, json={"name": "Hacked"}).status_code
        == 404
    )
    assert client.delete(f"/monitors/{mid}", headers=headers_b).status_code == 404
    assert client.get(f"/monitors/{mid}/results", headers=headers_b).status_code == 404
    assert client.post(f"/monitors/{mid}/check", headers=headers_b).status_code == 404

    # User A's monitor still exists untouched
    still_there = client.get(f"/monitors/{mid}", headers=headers_a)
    assert still_there.status_code == 200
    assert still_there.json()["name"] == "Alice Secret API"


def test_per_user_monitor_cap_isolated(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    """User A hitting max_monitors returns 409 for A but does not block User B."""
    from app.config import get_settings

    monkeypatch.setenv("MAX_MONITORS", "2")
    get_settings.cache_clear()
    try:
        _, headers_a = _register_and_headers(client, "cap-a@example.com")
        _, headers_b = _register_and_headers(client, "cap-b@example.com")

        assert (
            client.post(
                "/monitors/", headers=headers_a, json={"name": "A1", "url": "https://a1.com"}
            ).status_code
            == 201
        )
        assert (
            client.post(
                "/monitors/", headers=headers_a, json={"name": "A2", "url": "https://a2.com"}
            ).status_code
            == 201
        )
        blocked = client.post(
            "/monitors/", headers=headers_a, json={"name": "A3", "url": "https://a3.com"}
        )
        assert blocked.status_code == 409
        assert blocked.json() == {"detail": "monitor limit reached"}

        # User B can still create their own monitor
        b_resp = client.post(
            "/monitors/", headers=headers_b, json={"name": "B1", "url": "https://b1.com"}
        )
        assert b_resp.status_code == 201
    finally:
        get_settings.cache_clear()


def test_migration_backfills_preexisting_monitors_safely() -> None:
    """
    Verify Alembic upgrade handles a database with pre-existing monitor rows:
    downgrade to a1e2c3d4e5f6 -> insert raw monitor -> upgrade head -> verify fallback owner
    -> verify downgrade -1 removes owner_id cleanly while leaving users table -> re-upgrade head.
    """
    project_root = Path(__file__).resolve().parent.parent
    alembic_cfg = Config(str(project_root / "alembic.ini"))

    try:
        command.downgrade(alembic_cfg, "a1e2c3d4e5f6")

        with sync_engine.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO monitors (name, url, check_interval_seconds, status) "
                    "VALUES ('Preexisting Monitor', 'https://legacy.example.com', 60, 'pending')"
                )
            )

        command.upgrade(alembic_cfg, "head")

        with get_sync_db() as session:
            row = session.execute(
                text("SELECT name, owner_id FROM monitors WHERE name = 'Preexisting Monitor'")
            ).fetchone()
            assert row is not None
            assert row[1] is not None

            fallback = session.execute(
                text("SELECT id, email, is_active FROM users WHERE id = :uid"),
                {"uid": row[1]},
            ).fetchone()
            assert fallback is not None
            assert fallback[1] == "legacy-data@localhost"
            assert fallback[2] is False

        # Test downgrade -1 drops owner_id column while preserving users table
        command.downgrade(alembic_cfg, "-1")
        cols_after_down = {c["name"] for c in inspect(sync_engine).get_columns("monitors")}
        assert "owner_id" not in cols_after_down
        assert "users" in inspect(sync_engine).get_table_names()
    finally:
        command.upgrade(alembic_cfg, "head")
        # Ensure clean state for subsequent tests
        assert "owner_id" in {c["name"] for c in inspect(sync_engine).get_columns("monitors")}
        with sync_engine.begin() as conn:
            conn.execute(
                text("TRUNCATE TABLE ping_results, monitors, users RESTART IDENTITY CASCADE;")
            )
        # Unused import guard check
        assert Monitor is not None
