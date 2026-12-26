"""
PingGuard API Application.

The API validates and stores; all outbound probes run in Celery workers.
FastAPI application entry point implementing asynchronous REST endpoints for
monitor registration, retrieval, update, listing, and on-demand checks.
"""

import asyncio
import uuid
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from enum import Enum
from typing import Annotated

import redis.asyncio as aioredis
from fastapi import (
    APIRouter,
    Depends,
    FastAPI,
    HTTPException,
    Path,
    Query,
    Request,
    status,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app import __version__
from app.auth import create_access_token, hash_password, verify_password
from app.config import get_settings
from app.db import engine, get_db
from app.enums import MonitorStatus
from app.logging_config import REQUEST_ID_REGEX, configure_logging, request_id_var
from app.models import Monitor, PingResult, User
from app.ratelimit import rate_limit_login, rate_limit_register, rate_limit_write
from app.schemas import (
    LoginRequest,
    MonitorCheckResponse,
    MonitorCreate,
    MonitorRead,
    MonitorUpdate,
    PingResultRead,
    RegisterResponse,
    TokenResponse,
    UserCreate,
)
from app.security import get_current_user
from app.tasks import execute_ping

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize structured logging on application startup."""
    configure_logging(level=settings.log_level, json_logs=settings.log_json)
    yield


# Application metadata for OpenAPI /docs and /redoc
app = FastAPI(
    title="PingGuard API",
    description=(
        "Distributed Uptime Monitoring System.\n\n"
        "Provides non-blocking endpoints backed durably by PostgreSQL via SQLAlchemy 2.0 Async.\n"
        "Manages monitor definitions and scheduling states."
    ),
    version=__version__,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)


@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    """
    Middleware injecting correlated request ID.
    Accepts valid incoming X-Request-ID header, otherwise generates new UUID hex.
    """
    incoming = request.headers.get("X-Request-ID")
    req_id = incoming if incoming and REQUEST_ID_REGEX.match(incoming) else uuid.uuid4().hex

    token = request_id_var.set(req_id)
    try:
        response = await call_next(request)
        response.headers["X-Request-ID"] = req_id
        return response
    finally:
        request_id_var.reset(token)


if settings.cors_allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
        max_age=600,
    )


async def check_database_readiness(session: AsyncSession | None = None) -> bool:
    """Probe PostgreSQL database using async session or engine with 2-second timeout."""
    try:
        async with asyncio.timeout(2.0):
            if session is not None:
                await session.execute(text("SELECT 1"))
            else:
                async with engine.connect() as conn:
                    await conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


async def check_redis_readiness() -> bool:
    """Probe Redis broker using PING with 2-second timeout."""
    try:
        async with asyncio.timeout(2.0):
            client = aioredis.from_url(settings.redis_broker_url)
            try:
                await client.ping()
            finally:
                await client.aclose()
        return True
    except Exception:
        return False


@app.get(
    "/health",
    tags=["System"],
    summary="Health check",
    description="Returns the operational status of the PingGuard API service.",
)
async def health_check() -> dict[str, str]:
    """Basic service health check endpoint for container orchestrators and uptime probes."""
    return {
        "status": "healthy",
        "service": "PingGuard API",
        "version": __version__,
    }


@app.get(
    "/ready",
    tags=["System"],
    summary="Readiness check",
    description="Verifies operational connectivity to database and Redis dependencies.",
)
async def readiness_check(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> JSONResponse:
    """
    Readiness check validating downstream PostgreSQL and Redis connectivity.
    Returns HTTP 200 {'status': 'ready'} on full health,
    or HTTP 503 {'status': 'not_ready', 'failed': [...]} on dependency failure.
    """
    db_ok, redis_ok = await asyncio.gather(
        check_database_readiness(db),
        check_redis_readiness(),
    )

    if db_ok and redis_ok:
        return JSONResponse(status_code=status.HTTP_200_OK, content={"status": "ready"})

    failed: list[str] = []
    if not db_ok:
        failed.append("database")
    if not redis_ok:
        failed.append("redis")

    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"status": "not_ready", "failed": failed},
    )


auth_router = APIRouter(prefix="/auth", tags=["Auth"])

INVALID_CREDENTIALS_ERROR = "invalid email or password"


@auth_router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_register)],
    summary="Register a new user account",
    description="Creates a user account with a lowercased email and returns an immediate JWT.",
)
async def register_user(
    payload: UserCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> RegisterResponse:
    """Register a new account and return an access token for immediate login."""
    normalized_email = str(payload.email).strip().lower()
    existing = await db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="an account with this email already exists",
        )

    user = User(
        email=normalized_email,
        hashed_password=hash_password(payload.password),
        is_active=True,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    expires_in = get_settings().jwt_expire_minutes * 60
    token = create_access_token(user.id)
    return RegisterResponse(
        access_token=token,
        expires_in=expires_in,
        id=user.id,
        email=user.email,
    )


@auth_router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit_login)],
    summary="Log in with email and password",
    description="Authenticates an account and returns a JWT bearer token.",
)
async def login_user(
    payload: LoginRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    """Authenticate an existing account without revealing whether email or password failed."""
    normalized_email = str(payload.email).strip().lower()
    user = await db.scalar(select(User).where(User.email == normalized_email))
    if (
        user is None
        or not user.is_active
        or not verify_password(payload.password, user.hashed_password)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS_ERROR,
            headers={"WWW-Authenticate": "Bearer"},
        )

    expires_in = get_settings().jwt_expire_minutes * 60
    token = create_access_token(user.id)
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
    )


router = APIRouter(
    prefix="/monitors",
    tags=["Monitors"],
    dependencies=[Depends(get_current_user)],
)


async def _get_owned_monitor(
    monitor_id: int,
    owner_id: int,
    db: AsyncSession,
) -> Monitor:
    """Fetch a monitor owned by `owner_id`, returning 404 for both missing and foreign rows."""
    stmt = select(Monitor).where(Monitor.id == monitor_id, Monitor.owner_id == owner_id)
    monitor = await db.scalar(stmt)
    if monitor is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Monitor not found",
        )
    return monitor


@router.post(
    "/",
    response_model=MonitorRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_write)],
    summary="Create a new monitor",
    description=(
        "Validates and persists a new monitor endpoint in PostgreSQL. "
        "Initial status is set to PENDING. No outbound network probe is performed in this request."
    ),
)
async def create_monitor(
    payload: MonitorCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> MonitorRead:
    """
    Asynchronously registers a target URL for monitoring in PostgreSQL.

    - Enforces per-account max_monitors limit.
    - Sets owner_id server-side from the authenticated user.
    - Initializes status to PENDING and marks next_check_at as due immediately.
    """
    settings = get_settings()
    count = await db.scalar(
        select(func.count()).select_from(Monitor).where(Monitor.owner_id == current_user.id)
    )
    if count is not None and count >= settings.max_monitors:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="monitor limit reached",
        )

    now = datetime.now(UTC)

    monitor = Monitor(
        owner_id=current_user.id,
        name=payload.name,
        url=str(payload.url),
        check_interval_seconds=payload.check_interval_seconds,
        status=MonitorStatus.PENDING.value,
        last_checked_at=None,
        next_check_at=now,
    )
    db.add(monitor)
    await db.commit()
    await db.refresh(monitor)
    return MonitorRead.model_validate(monitor)


@router.get(
    "/{monitor_id}",
    response_model=MonitorRead,
    summary="Get monitor by ID",
    description="Retrieves configuration and status for a single monitor owned by the user.",
)
async def get_monitor(
    monitor_id: Annotated[int, Path(..., description="The unique integer ID of the monitor", ge=1)],
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> MonitorRead:
    """Fetch a single monitor owned by the authenticated user (404 otherwise)."""
    monitor = await _get_owned_monitor(monitor_id, current_user.id, db)
    return MonitorRead.model_validate(monitor)


@router.patch(
    "/{monitor_id}",
    response_model=MonitorRead,
    dependencies=[Depends(rate_limit_write)],
    summary="Update monitor (Partial)",
    description=("Partially updates an existing monitor's name or check interval in PostgreSQL."),
)
@router.put(
    "/{monitor_id}",
    response_model=MonitorRead,
    dependencies=[Depends(rate_limit_write)],
    summary="Update monitor",
    description=("Updates an existing monitor's configuration in PostgreSQL."),
)
async def update_monitor(
    monitor_id: Annotated[int, Path(..., description="The unique integer ID of the monitor", ge=1)],
    payload: MonitorUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> MonitorRead:
    """Update a monitor owned by the authenticated user (404 otherwise)."""
    monitor = await _get_owned_monitor(monitor_id, current_user.id, db)

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if hasattr(monitor, key):
            val_to_set = value.value if isinstance(value, Enum) else value
            setattr(monitor, key, val_to_set)

    await db.commit()
    await db.refresh(monitor)
    return MonitorRead.model_validate(monitor)


@router.get(
    "/",
    response_model=list[MonitorRead],
    summary="List all monitors",
    description="Retrieves a paginated list of monitors owned by the authenticated user.",
)
async def list_monitors(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    skip: Annotated[int, Query(description="Number of records to skip (offset)", ge=0)] = 0,
    limit: Annotated[int, Query(description="Maximum records to return", ge=1, le=1000)] = 100,
) -> list[MonitorRead]:
    """Retrieve a paginated slice of the authenticated user's monitors."""
    stmt = (
        select(Monitor)
        .where(Monitor.owner_id == current_user.id)
        .order_by(Monitor.id.asc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(stmt)
    return [MonitorRead.model_validate(m) for m in result.scalars().all()]


@router.delete(
    "/{monitor_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(rate_limit_write)],
    summary="Delete monitor",
    description="Deletes an existing monitor and all associated probe results (CASCADE).",
)
async def delete_monitor(
    monitor_id: Annotated[int, Path(..., description="The unique integer ID of the monitor", ge=1)],
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> None:
    """Delete a monitor owned by the authenticated user (404 otherwise)."""
    monitor = await _get_owned_monitor(monitor_id, current_user.id, db)
    await db.delete(monitor)
    await db.commit()
    return None


@router.get(
    "/{monitor_id}/results",
    response_model=list[PingResultRead],
    summary="Get monitor probe results",
    description=("Retrieves historical probe results for a monitor, ordered most recent first."),
)
async def get_monitor_results(
    monitor_id: Annotated[int, Path(..., description="The unique integer ID of the monitor", ge=1)],
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    limit: Annotated[int, Query(description="Maximum results to return", ge=1, le=500)] = 50,
) -> list[PingResultRead]:
    """Retrieve probe telemetry for a monitor owned by the authenticated user (404 otherwise)."""
    await _get_owned_monitor(monitor_id, current_user.id, db)
    stmt = (
        select(PingResult)
        .where(PingResult.monitor_id == monitor_id)
        .order_by(PingResult.checked_at.desc())
        .limit(limit)
    )
    res = await db.execute(stmt)
    return [PingResultRead.model_validate(r) for r in res.scalars().all()]


@router.post(
    "/{monitor_id}/check",
    response_model=MonitorCheckResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(rate_limit_write)],
    summary="Queue on-demand probe check (results appear via GET /monitors/{id}/results)",
    description=(
        "Enqueues an immediate health probe task for the specified monitor to Celery workers. "
        "Returns HTTP 202 Accepted immediately without performing outbound network I/O in the API. "
        "Historical and latest results can be retrieved via "
        "GET /monitors/{monitor_id}/results."
    ),
)
async def trigger_monitor_check(
    monitor_id: Annotated[int, Path(..., description="The unique integer ID of the monitor", ge=1)],
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> MonitorCheckResponse:
    """Queue an on-demand probe for a monitor owned by the authenticated user (404 otherwise)."""
    monitor = await _get_owned_monitor(monitor_id, current_user.id, db)
    await db.close()

    execute_ping.delay(monitor.id)
    return MonitorCheckResponse(status="queued", monitor_id=monitor.id)


app.include_router(auth_router)
app.include_router(router)
