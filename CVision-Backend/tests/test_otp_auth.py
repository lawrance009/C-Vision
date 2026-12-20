"""Passwordless sign-in: code rules, attempt limits, expiry, enumeration, and rate limits."""

from datetime import datetime, timedelta

import mongomock
import pytest
from fastapi.testclient import TestClient

import app.database as database
import app.routers.auth as auth_router
import app.services.otp as otp
import app.services.rate_limit as rate_limit
from main import app

EMAIL = "jordan@example.com"


@pytest.fixture()
def db(monkeypatch):
    db = mongomock.MongoClient()["cvision_test"]
    monkeypatch.setattr(database, "_database", db)
    # Skip the TTL indexes: mongomock runs TTL deletion against the real clock, which would
    # wipe documents the tests create at fixed past times. In MongoDB TTL is only cleanup;
    # the code itself checks every expiry, and that's what these tests cover.
    monkeypatch.setattr(otp, "_indexes_ready", True)
    monkeypatch.setattr(rate_limit, "_indexes_ready", True)
    return db


@pytest.fixture()
def outbox(monkeypatch):
    sent = []
    monkeypatch.setattr(auth_router, "send_email", lambda to, subject, text: sent.append({"to": to, "subject": subject, "text": text}))
    return sent


@pytest.fixture()
def client(db, outbox):
    return TestClient(app)


def code_from(mail):
    return mail["subject"].split()[0]


def add_user(db, email=EMAIL, name="Jordan Ellis"):
    db["users"].insert_one({"email": email, "full_name": name, "created_at": datetime.utcnow()})


# ---------- services/otp.py ----------

def test_code_is_six_digits_and_never_stored_in_plain_text(db):
    issued = otp.issue(EMAIL, purpose="login", db=db)
    assert len(issued.code) == 6 and issued.code.isdigit()
    stored = db["login_codes"].find_one({"_id": EMAIL})
    assert issued.code not in str(stored)


def test_correct_code_works_once(db):
    code = otp.issue(EMAIL, purpose="login", db=db).code
    otp.verify(EMAIL, code, db=db)
    with pytest.raises(otp.OtpError) as e:
        otp.verify(EMAIL, code, db=db)
    assert e.value.reason == "expired"


def test_code_expires_after_five_minutes(db):
    t0 = datetime(2026, 1, 1, 12, 0, 0)
    code = otp.issue(EMAIL, purpose="login", db=db, now=t0).code
    with pytest.raises(otp.OtpError) as e:
        otp.verify(EMAIL, code, db=db, now=t0 + timedelta(minutes=5, seconds=1))
    assert e.value.reason == "expired"


def test_two_misses_allowed_third_kills_the_code(db):
    code = otp.issue(EMAIL, purpose="login", db=db).code
    wrong = "000000" if code != "000000" else "111111"
    for left in (2, 1):
        with pytest.raises(otp.OtpError) as e:
            otp.verify(EMAIL, wrong, db=db)
        assert e.value.reason == "wrong_code" and e.value.attempts_left == left
    with pytest.raises(otp.OtpError) as e:
        otp.verify(EMAIL, wrong, db=db)
    assert e.value.reason == "too_many_attempts"
    # Even the right code is useless now.
    with pytest.raises(otp.OtpError):
        otp.verify(EMAIL, code, db=db)


def test_new_code_replaces_old_and_resend_has_a_cooldown(db):
    t0 = datetime(2026, 1, 1, 12, 0, 0)
    first = otp.issue(EMAIL, purpose="login", db=db, now=t0).code
    with pytest.raises(otp.ResendTooSoon) as e:
        otp.issue(EMAIL, purpose="login", db=db, now=t0 + timedelta(seconds=20))
    assert e.value.retry_after == 40
    second = otp.issue(EMAIL, purpose="login", db=db, now=t0 + timedelta(seconds=61)).code
    if first != second:
        with pytest.raises(otp.OtpError):
            otp.verify(EMAIL, first, db=db, now=t0 + timedelta(seconds=62))
    otp.verify(EMAIL, second, db=db, now=t0 + timedelta(seconds=62))


# ---------- services/rate_limit.py ----------

def test_rate_limit_counts_per_key_and_resets_with_the_window(db):
    limit = rate_limit.Limit("t", hits=2, seconds=60)
    t0 = datetime(2026, 1, 1, 12, 0, 10)
    rate_limit.hit(limit, "a", db=db, now=t0)
    rate_limit.hit(limit, "a", db=db, now=t0)
    rate_limit.hit(limit, "b", db=db, now=t0)  # other keys are separate
    with pytest.raises(rate_limit.RateLimited) as e:
        rate_limit.hit(limit, "a", db=db, now=t0)
    assert e.value.retry_after == 50
    rate_limit.hit(limit, "a", db=db, now=t0 + timedelta(seconds=50))  # next window


# ---------- the API ----------

def test_signup_flow_creates_the_account(client, db, outbox):
    r = client.post("/api/auth/request-code", json={"email": "New@Example.com", "purpose": "signup", "full_name": "Sam Rivera"})
    assert r.status_code == 200 and r.json()["expires_in"] == 300
    assert outbox[0]["to"] == "new@example.com"
    r = client.post("/api/auth/verify-code", json={"email": "new@example.com", "code": code_from(outbox[0])})
    assert r.status_code == 200, r.text
    assert r.json()["user"]["full_name"] == "Sam Rivera"
    assert db["users"].find_one({"email": "new@example.com"})["auth_providers"] == ["email"]


def test_login_flow_for_existing_user(client, db, outbox):
    add_user(db)
    client.post("/api/auth/request-code", json={"email": EMAIL})
    r = client.post("/api/auth/verify-code", json={"email": EMAIL, "code": code_from(outbox[0])})
    assert r.status_code == 200 and r.json()["access_token"]
    assert db["users"].count_documents({}) == 1


def test_unknown_email_gets_the_same_answer_but_no_code(client, db, outbox):
    add_user(db)
    known = client.post("/api/auth/request-code", json={"email": EMAIL}).json()
    unknown = client.post("/api/auth/request-code", json={"email": "nobody@example.com"}).json()
    assert known == unknown
    assert db["login_codes"].find_one({"_id": "nobody@example.com"}) is None
    assert "no account" in outbox[1]["text"]


def test_wrong_code_responses_tell_the_screen_what_to_do(client, db, outbox):
    add_user(db)
    client.post("/api/auth/request-code", json={"email": EMAIL})
    wrong = "000000" if code_from(outbox[0]) != "000000" else "111111"
    r1 = client.post("/api/auth/verify-code", json={"email": EMAIL, "code": wrong})
    r2 = client.post("/api/auth/verify-code", json={"email": EMAIL, "code": wrong})
    r3 = client.post("/api/auth/verify-code", json={"email": EMAIL, "code": wrong})
    assert (r1.status_code, r1.json()["attempts_left"]) == (400, 2)
    assert (r2.status_code, r2.json()["attempts_left"]) == (400, 1)
    assert (r3.status_code, r3.json()["reason"]) == (410, "too_many_attempts")


def test_requesting_codes_is_rate_limited_per_email(client, db, outbox, monkeypatch):
    add_user(db)
    monkeypatch.setattr(otp, "RESEND_COOLDOWN_SECONDS", 0)
    for _ in range(auth_router.REQUEST_PER_EMAIL.hits):
        assert client.post("/api/auth/request-code", json={"email": EMAIL}).status_code == 200
    r = client.post("/api/auth/request-code", json={"email": EMAIL})
    assert r.status_code == 429 and int(r.headers["Retry-After"]) > 0


def test_resend_too_soon_is_429_with_retry_after(client, db, outbox):
    add_user(db)
    client.post("/api/auth/request-code", json={"email": EMAIL})
    r = client.post("/api/auth/request-code", json={"email": EMAIL})
    assert r.status_code == 429 and 0 < int(r.headers["Retry-After"]) <= 60


def test_password_endpoints_are_gone(client):
    assert client.post("/api/auth/login", json={"email": EMAIL, "password": "x" * 10}).status_code in (404, 405)
    assert client.post("/api/auth/signup", json={"email": EMAIL, "password": "x" * 10, "full_name": "x"}).status_code in (404, 405)
