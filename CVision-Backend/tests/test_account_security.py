"""Login tokens, one account per email, and the caller's IP behind a proxy."""

from datetime import datetime, timedelta

import jwt
import mongomock
import pytest
from pymongo.errors import DuplicateKeyError
from starlette.requests import Request

import app.database as database
import app.routers.auth as auth_router
from app.auth import SECRET_KEY, create_access_token, decode_access_token


def test_token_round_trip():
    assert decode_access_token(create_access_token({"sub": "u1"}))["sub"] == "u1"


def test_bad_tokens_are_refused():
    exp = datetime.utcnow() + timedelta(hours=1)
    assert decode_access_token(create_access_token({"sub": "u1"}, timedelta(seconds=-5))) is None
    assert decode_access_token(jwt.encode({"sub": "u1", "exp": exp}, "x" * 40, algorithm="HS256")) is None
    assert decode_access_token(jwt.encode({"sub": "u1", "exp": exp}, None, algorithm="none")) is None
    assert decode_access_token("not-a-token") is None


@pytest.fixture()
def users(monkeypatch):
    monkeypatch.setattr(database, "_database", mongomock.MongoClient()["cvision_test"])
    monkeypatch.setattr(auth_router, "_users_index_ready", False)
    return auth_router._users()


def test_database_refuses_a_second_account_for_an_email(users):
    users.insert_one({"email": "a@example.com"})
    with pytest.raises(DuplicateKeyError):
        users.insert_one({"email": "a@example.com"})


def test_parallel_signup_returns_the_same_account(users):
    first = auth_router._insert_user({"email": "a@example.com", "full_name": "First"})
    second = auth_router._insert_user({"email": "a@example.com", "full_name": "Second"})
    assert second["_id"] == first["_id"] and users.count_documents({}) == 1


def test_old_duplicates_do_not_break_sign_in(monkeypatch):
    db = mongomock.MongoClient()["cvision_test"]
    db["users"].insert_many([{"email": "a@example.com"}, {"email": "a@example.com"}])
    monkeypatch.setattr(database, "_database", db)
    monkeypatch.setattr(auth_router, "_users_index_ready", False)
    assert auth_router._users().count_documents({}) == 2


def _request(forwarded):
    return Request({"type": "http", "client": ("10.0.0.1", 1), "headers": [(b"x-forwarded-for", forwarded.encode())]})


@pytest.mark.parametrize("hops, forwarded, expected", [
    ("0", "6.6.6.6", "10.0.0.1"),            # no proxy: the header is just a claim
    ("1", "6.6.6.6, 9.9.9.9", "9.9.9.9"),    # the client faked the first entry
    ("2", "9.9.9.9, 172.16.0.1", "9.9.9.9"),
    ("2", "9.9.9.9", "10.0.0.1"),            # fewer hops than expected: don't trust it
])
def test_client_ip_ignores_faked_headers(monkeypatch, hops, forwarded, expected):
    monkeypatch.setenv("TRUSTED_PROXY_HOPS", hops)
    assert auth_router._client_ip(_request(forwarded)) == expected
