"""
Rate limiting facilities for PingGuard write operations.

Provides fixed-window rate limiting backed by Redis with in-memory fallback for testing,
enforcing a fail-open policy so that rate limiter outages never disrupt service uptime monitoring.
"""

import hashlib
import logging
import time
from collections.abc import Callable
from typing import Annotated, Any, Protocol

import redis.asyncio as aioredis
from fastapi import Depends, HTTPException, Request, status

from app.config import get_settings

logger = logging.getLogger("app.ratelimit")
logger.disabled = False


class RateLimiter(Protocol):
    """Protocol defining the rate limiter interface."""

    async def hit(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int]:
        """
        Record an access hit for a key.
        Returns a tuple of (allowed: bool, retry_after_seconds: int).
        """
        ...


class RedisRateLimiter:
    """Fixed-window rate limiter backed by Redis using INCR and EXPIRE pipeline."""

    def __init__(self, redis_url: str | None = None, client: Any = None) -> None:
        self._redis_url = redis_url
        self._client = client

    async def _get_client(self) -> Any:
        if self._client is None:
            self._client = aioredis.from_url(self._redis_url, decode_responses=True)
        return self._client

    async def hit(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int]:
        redis_key = f"rl:{key}"
        try:
            client = await self._get_client()
            async with client.pipeline(transaction=True) as pipe:
                pipe.incr(redis_key)
                pipe.ttl(redis_key)
                count, ttl = await pipe.execute()

            # Set expiration if key was newly created or has no TTL
            if ttl < 0:
                await client.expire(redis_key, window_seconds)
                ttl = window_seconds

            if count <= limit:
                return True, 0

            retry_after = max(1, int(ttl))
            return False, retry_after
        except Exception as exc:
            logger.warning("Redis rate limiter unavailable (%s); failing open.", exc)
            return True, 0


class InMemoryRateLimiter:
    """In-memory fixed-window rate limiter with injectable clock for deterministic testing."""

    def __init__(self, clock: Callable[[], float] | None = None) -> None:
        self._clock = clock or time.monotonic
        self._data: dict[str, tuple[int, float]] = {}

    async def hit(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int]:
        now = self._clock()
        if key not in self._data:
            self._data[key] = (1, now + window_seconds)
            return True, 0

        count, reset_at = self._data[key]
        if now >= reset_at:
            self._data[key] = (1, now + window_seconds)
            return True, 0

        if count < limit:
            self._data[key] = (count + 1, reset_at)
            return True, 0

        retry_after = max(1, int(reset_at - now))
        return False, retry_after


_limiter_instance: RedisRateLimiter | None = None


def get_rate_limiter() -> RateLimiter:
    """Dependency provider returning the active rate limiter."""
    global _limiter_instance
    if _limiter_instance is None:
        settings = get_settings()
        _limiter_instance = RedisRateLimiter(settings.redis_broker_url)
    return _limiter_instance


def _client_ip_key(request: Request, prefix: str) -> str:
    if request.client and request.client.host:
        return f"{prefix}:ip:{request.client.host}"
    return f"{prefix}:unknown_client"


async def _enforce_rate_limit(
    limiter: RateLimiter,
    key: str,
    limit: int,
    window_seconds: int,
) -> None:
    try:
        allowed, retry_after = await limiter.hit(
            key=key,
            limit=limit,
            window_seconds=window_seconds,
        )
    except Exception as exc:
        logger.disabled = False
        logger.warning("Redis rate limiter check failed (%s); failing open.", exc)
        return

    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="rate limit exceeded",
            headers={"Retry-After": str(retry_after)},
        )


async def rate_limit_write(
    request: Request,
    limiter: Annotated[RateLimiter, Depends(get_rate_limiter)],
) -> None:
    """
    FastAPI dependency applying per-bearer-token (or IP fallback) write rate limiting.
    Raises HTTP 429 Too Many Requests if rate limit is exceeded.
    """
    settings = get_settings()
    auth_header = request.headers.get("Authorization")
    if auth_header:
        key = f"write:{hashlib.sha256(auth_header.encode('utf-8')).hexdigest()[:16]}"
    else:
        key = _client_ip_key(request, "write")

    await _enforce_rate_limit(
        limiter=limiter,
        key=key,
        limit=settings.rate_limit_writes_per_minute,
        window_seconds=60,
    )


async def rate_limit_register(
    request: Request,
    limiter: Annotated[RateLimiter, Depends(get_rate_limiter)],
) -> None:
    """Strict IP-based hourly rate limit for public account registration."""
    settings = get_settings()
    await _enforce_rate_limit(
        limiter=limiter,
        key=_client_ip_key(request, "register"),
        limit=settings.rate_limit_register_per_hour,
        window_seconds=3600,
    )


async def rate_limit_login(
    request: Request,
    limiter: Annotated[RateLimiter, Depends(get_rate_limiter)],
) -> None:
    """Strict IP-based hourly rate limit for login attempts."""
    settings = get_settings()
    await _enforce_rate_limit(
        limiter=limiter,
        key=_client_ip_key(request, "login"),
        limit=settings.rate_limit_login_per_hour,
        window_seconds=3600,
    )
