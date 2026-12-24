"""Failures must reach the page as readable replies, and only our own site may call the API."""

import pytest
from fastapi.testclient import TestClient
from pymongo.errors import ServerSelectionTimeoutError

import app.routers.auth as auth_router
from app.config import DEV_ORIGINS, allowed_origins
from main import app

ORIGIN = allowed_origins()[0]
BODY = {"email": "jordan@example.com", "purpose": "login"}


def _failing(monkeypatch, error):
    def boom(*args, **kwargs):
        raise error
    monkeypatch.setattr(auth_router.rate_limit, "hit", boom)
    return TestClient(app).post("/api/auth/request-code", json=BODY, headers={"Origin": ORIGIN})


def test_a_crash_is_readable_by_the_browser(monkeypatch):
    r = _failing(monkeypatch, RuntimeError("secret detail"))
    assert r.status_code == 500
    assert r.headers["access-control-allow-origin"] == ORIGIN
    assert "secret detail" not in r.text


def test_database_down_says_so(monkeypatch):
    r = _failing(monkeypatch, ServerSelectionTimeoutError("shard-00.internal:27017 refused"))
    assert r.status_code == 503
    assert "database" in r.json()["detail"]
    assert "shard-00" not in r.text
    assert r.headers["access-control-allow-origin"] == ORIGIN


def test_other_websites_are_not_allowed():
    r = TestClient(app).get("/", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in r.headers


def test_origins_come_from_the_environment(monkeypatch):
    monkeypatch.setenv("FRONTEND_ORIGINS", "https://a.example/, https://b.example")
    assert allowed_origins() == ["https://a.example", "https://b.example"]


def test_production_needs_explicit_origins(monkeypatch):
    monkeypatch.delenv("FRONTEND_ORIGINS", raising=False)
    monkeypatch.setenv("APP_ENV", "development")
    assert allowed_origins() == DEV_ORIGINS
    monkeypatch.setenv("APP_ENV", "production")
    with pytest.raises(RuntimeError):
        allowed_origins()
    monkeypatch.setenv("FRONTEND_ORIGINS", "*")
    with pytest.raises(RuntimeError):
        allowed_origins()
