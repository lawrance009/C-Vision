"""A half-configured server must not start, and error reports must not carry anyone's data."""

import json

import pytest

from app.config import check_production
from app.monitoring import setup_monitoring

SETTINGS = {
    "MONGODB_URI": "mongodb://db", "OPENAI_API_KEY": "k", "SMTP_HOST": "smtp.example.com",
    "MAIL_FROM": "a@example.com", "FRONTEND_ORIGINS": "https://a.example",
}


def test_production_names_what_is_missing(monkeypatch):
    for name, value in SETTINGS.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setenv("APP_ENV", "production")
    check_production()
    monkeypatch.delenv("SMTP_HOST")
    with pytest.raises(RuntimeError, match="SMTP_HOST"):
        check_production()
    monkeypatch.setenv("APP_ENV", "development")
    check_production()


def test_monitoring_is_off_without_a_dsn(monkeypatch):
    monkeypatch.delenv("SENTRY_DSN", raising=False)
    assert setup_monitoring() is False


def test_error_reports_hold_no_personal_data(monkeypatch):
    """Runs the real Sentry library with sending switched off, and reads what it would have sent."""
    sentry_sdk = pytest.importorskip("sentry_sdk")
    import logging

    import app.monitoring as monitoring

    reports = []
    real = monitoring.scrub

    def capture(event, hint=None):
        reports.append(real(event, hint))
        return None  # nothing leaves this machine

    monkeypatch.setattr(monitoring, "scrub", capture)
    monkeypatch.setenv("SENTRY_DSN", "https://key@sentry.invalid/1")
    try:
        assert setup_monitoring() is True
        log = logging.getLogger("cvision.http")
        cv_text, email = "-".join(["SECRET", "CV"]), "@".join(["jordan", "example.com"])  # built here so the source line doesn't match
        try:
            raise ValueError(f"duplicate key {email} {cv_text}")
        except ValueError:
            log.exception("request.crashed", extra={"ctx": {"path": "/x", "error": cv_text}})
    finally:
        sentry_sdk.init()  # back to "off" for the other tests
    assert len(reports) == 1
    sent = json.dumps(reports[0], default=str)
    assert "ValueError" in sent and "request.crashed" in sent
    assert cv_text not in sent and email not in sent
