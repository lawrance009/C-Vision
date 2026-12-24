"""Settings read from the environment that more than one module needs."""

import os

DEV_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]


def is_production() -> bool:
    return os.getenv("APP_ENV", "development").strip().lower() == "production"


def allowed_origins() -> list[str]:
    """
    Websites allowed to call the API: FRONTEND_ORIGINS, comma-separated.
    Development falls back to the local frontend. Production refuses to start without it.
    """
    origins = [o.strip().rstrip("/") for o in os.getenv("FRONTEND_ORIGINS", "").split(",") if o.strip()]
    if "*" in origins:
        raise RuntimeError("FRONTEND_ORIGINS must list real addresses, not *")
    if origins:
        return origins
    if is_production():
        raise RuntimeError("FRONTEND_ORIGINS is not set. Add your frontend address, e.g. https://cvision.app")
    return DEV_ORIGINS


def trusted_proxy_hops() -> int:
    """How many of our own proxies sit in front of the app (0 when run directly)."""
    return max(0, int(os.getenv("TRUSTED_PROXY_HOPS", "0") or 0))
