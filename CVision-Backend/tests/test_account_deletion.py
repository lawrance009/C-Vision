"""'Delete my data' must remove everything a person stored, and nobody else's."""

import re
from datetime import datetime
from pathlib import Path

import mongomock
import pytest
from bson import ObjectId
from fastapi.testclient import TestClient

import app.database as database
import app.routers.analysis as analysis
import app.routers.auth as auth_router
import app.services.account as account
from app.auth import create_access_token
from app.services import rate_limit
from main import app

APP = Path(__file__).parent.parent / "app"
CV = "Jordan Ellis. Built a patient booking app in React, used daily by 40,000 people."


@pytest.fixture()
def db(monkeypatch):
    db = mongomock.MongoClient()["cvision_test"]
    monkeypatch.setattr(database, "_database", db)
    monkeypatch.setattr(rate_limit, "_indexes_ready", True)
    monkeypatch.setattr(auth_router, "_users_index_ready", True)
    return db


def person(db, email):
    uid = str(db["users"].insert_one({"email": email, "full_name": "P", "created_at": datetime.utcnow()}).inserted_id)
    for name in account.USER_COLLECTIONS:
        db[name].insert_many([{"user_id": uid, "n": 1}, {"user_id": uid, "n": 2}])
    db["login_codes"].insert_one({"_id": email.lower(), "code_hash": "x"})
    return uid, {"Authorization": f"Bearer {create_access_token({'sub': uid, 'email': email})}"}


def left_for(db, uid):
    return sum(db[name].count_documents({"user_id": uid}) for name in account.USER_COLLECTIONS)


def test_deletes_everything_for_that_person_only(db):
    a, a_headers = person(db, "Jordan@example.com")
    b, b_headers = person(db, "sam@example.com")
    client = TestClient(app)

    r = client.delete("/api/auth/me", headers=a_headers)
    assert r.status_code == 204 and r.content == b""
    assert left_for(db, a) == 0
    assert db["login_codes"].find_one({"_id": "jordan@example.com"}) is None
    # The old login token is dead too, on every device.
    assert client.get("/api/auth/me", headers=a_headers).status_code == 401

    assert left_for(db, b) == 2 * len(account.USER_COLLECTIONS)
    assert db["login_codes"].count_documents({}) == 1
    assert client.get("/api/auth/me", headers=b_headers).status_code == 200


def test_needs_a_login(db):
    person(db, "a@example.com")
    assert TestClient(app).delete("/api/auth/me").status_code in (401, 403)
    assert db["users"].count_documents({}) == 1


def test_a_failure_halfway_leaves_an_account_that_can_try_again(db, monkeypatch):
    uid, headers = person(db, "a@example.com")
    real = account._delete_content

    def fails(user_id):
        db["resumes"].delete_many({"user_id": user_id})
        raise RuntimeError("database went away")

    monkeypatch.setattr(account, "_delete_content", fails)
    assert TestClient(app).delete("/api/auth/me", headers=headers).status_code == 500
    assert account.account_exists(uid)

    monkeypatch.setattr(account, "_delete_content", real)
    assert TestClient(app).delete("/api/auth/me", headers=headers).status_code == 204
    assert left_for(db, uid) == 0


def test_a_check_still_running_does_not_bring_data_back(db, monkeypatch):
    uid, headers = person(db, "a@example.com")
    rid = str(db["resumes"].insert_one({"user_id": uid, "resume_text": CV}).inserted_id)

    def deleted_while_the_ai_thinks(cv, job):
        account.delete_account(uid, "a@example.com")
        return {"requirements": [{"requirement": "React", "skill": "React", "importance": "must", "status": "missing"}]}

    monkeypatch.setattr(analysis, "match_cv_to_job", deleted_while_the_ai_thinks)
    r = TestClient(app).post(
        "/api/analysis/analyze", data={"resume_id": rid, "job_description_text": "React"}, headers=headers
    )
    assert r.status_code == 401
    assert left_for(db, uid) == 0


def test_no_collection_is_forgotten():
    """A new collection must be added to USER_COLLECTIONS, or listed here with the reason it isn't."""
    not_personal_content = {"users"}  # deleted by its own line in delete_account
    source = "\n".join(p.read_text(encoding="utf-8") for p in APP.rglob("*.py"))
    used = set(re.findall(r'(?:\bdb|get_database\(\))\["(\w+)"\]', source))
    assert used - not_personal_content - {"login_codes"} == set(account.USER_COLLECTIONS)
    # Collections named by a constant: codes expire in minutes, limits within a day, ai_usage has no personal data.
    assert set(re.findall(r'^COLLECTION = "(\w+)"', source, re.M)) == {"login_codes", "rate_limits", "ai_usage"}
