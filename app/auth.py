"""
Password hashing and JWT access token utilities for PingGuard.

Uses bcrypt directly (avoiding unmaintained passlib compatibility issues on Python 3.12+)
and PyJWT for HS256/configured-algorithm bearer tokens. Never logs passwords, hashes, or secrets.
"""

from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.config import get_settings


class AuthError(Exception):
    """Raised when a bearer token is invalid, malformed, or expired."""


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt with a random salt."""
    hashed = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt())
    return hashed.decode("utf-8")


def verify_password(password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed_password.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(user_id: int) -> str:
    """Create a signed JWT carrying `sub` (stringified user id), `iat`, and `exp`."""
    settings = get_settings()
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + timedelta(minutes=settings.jwt_expire_minutes),
    }
    return jwt.encode(
        payload,
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )


def decode_access_token(token: str) -> int:
    """
    Decode and validate a signed JWT, returning the authenticated user id.

    Raises:
        AuthError: If the token signature is invalid, expired, or `sub` is missing/non-integer.
    """
    settings = get_settings()
    try:
        claims = jwt.decode(
            token,
            settings.jwt_secret_key.get_secret_value(),
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "exp", "iat"]},
        )
    except jwt.PyJWTError as exc:
        raise AuthError("invalid or expired token") from exc

    raw_sub = claims.get("sub")
    if not isinstance(raw_sub, str):
        raise AuthError("invalid or expired token")
    try:
        return int(raw_sub)
    except ValueError as exc:
        raise AuthError("invalid or expired token") from exc
