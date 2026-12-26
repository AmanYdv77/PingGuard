"""
Security and authentication dependencies for PingGuard.

Validates per-user JWT bearer tokens and resolves the active User row from PostgreSQL.
"""

from typing import Annotated

from fastapi import Depends, HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import AuthError, decode_access_token
from app.db import get_db
from app.models import User

bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Security(bearer_scheme)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    """
    FastAPI dependency authenticating requests via `Authorization: Bearer <token>`.

    Decodes the JWT, loads the matching User row, and verifies `is_active`.
    Raises HTTP 401 if the token is missing, invalid, expired, or the user is missing/inactive.
    """
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise _unauthorized()

    try:
        user_id = decode_access_token(credentials.credentials)
    except AuthError:
        raise _unauthorized() from None

    user = await db.get(User, user_id)
    if user is None or not user.is_active:
        raise _unauthorized()

    return user
