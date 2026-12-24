"""
CVision Backend - FastAPI Main Application
This is the entry point for our backend API server.
"""

import logging
import os
import re
import time
import uuid

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pymongo.errors import ConnectionFailure

from app.config import allowed_origins, check_production
from app.logging_setup import request_id, setup_logging
from app.monitoring import setup_monitoring

# Load environment variables
load_dotenv()
setup_logging()
check_production()
setup_monitoring()
log = logging.getLogger("cvision.http")

# Create FastAPI app instance
app = FastAPI(
    title="CVision API",
    description="AI-Powered Resume Analyzer and Builder",
    version="1.0.0"
)

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


_RID = re.compile(r"^[A-Za-z0-9-]{8,64}$")


@app.middleware("http")
async def request_context(request: Request, call_next):
    """Give every request an ID, time it, and log one line for it (no bodies, no query strings)."""
    incoming = request.headers.get("x-request-id", "")
    rid = incoming if _RID.match(incoming) else uuid.uuid4().hex[:12]
    token = request_id.set(rid)
    started = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        log.exception("request.crashed", extra={"ctx": {"method": request.method, "path": request.url.path}})
        response = JSONResponse(
            status_code=500,
            content={"detail": "Something went wrong on our side. Try again.", "request_id": rid},
        )
    ms = round((time.perf_counter() - started) * 1000)
    level = logging.WARNING if response.status_code >= 500 else logging.INFO
    log.log(level, "request", extra={"ctx": {"method": request.method, "path": request.url.path, "status": response.status_code, "ms": ms}})
    response.headers["X-Request-ID"] = rid
    request_id.reset(token)
    return response


# CORS: which websites may call this API from a browser.
# Added after the middleware above on purpose: the last one added is the outermost, so
# even a crash reply (500) gets the CORS header. Without it the browser hides the reply
# and the page wrongly says "check your connection".
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(),
    allow_credentials=False,  # we send a Bearer token, not cookies
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
    expose_headers=["Content-Disposition", "Retry-After", "X-Request-ID"],
)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    """Same 422 shape as FastAPI's default, minus the submitted values (they can include passwords)."""
    errors = [{k: v for k, v in e.items() if k in ("type", "loc", "msg")} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": errors})


@app.exception_handler(ConnectionFailure)
async def database_down_handler(request: Request, exc: ConnectionFailure):
    """The database can't be reached: say so plainly instead of a generic crash."""
    log.error("db.unreachable", extra={"ctx": {"path": request.url.path, "error": str(exc)[:200]}})
    return JSONResponse(
        status_code=503,
        content={"detail": "CVision can't reach its database right now. Try again in a minute."},
        headers={"Retry-After": "60"},
    )


# Import routers
from app.routers import auth, cv_builder, analysis

@app.get("/")
async def root():
    """Health check endpoint"""
    return {
        "message": "CVision API is running!",
        "status": "healthy"
    }

@app.get("/api/health")
async def health_check():
    """Detailed health check"""
    return {
        "status": "healthy",
        "service": "CVision Backend",
        "version": "1.0.0"
    }

# Include routers
app.include_router(auth.router, prefix="/api/auth", tags=["authentication"])
app.include_router(cv_builder.router, prefix="/api/cv", tags=["cv-builder"])
app.include_router(analysis.router, prefix="/api/analysis", tags=["analysis"])

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=os.getenv("HOST", "0.0.0.0"),
        port=int(os.getenv("PORT", 8000)),
        reload=True  # Auto-reload on code changes (development only)
    )

