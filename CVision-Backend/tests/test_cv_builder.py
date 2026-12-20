"""Saved CVs: layouts, version conflicts, rename/duplicate/delete, ownership, and PDF printing."""

import mongomock
import pytest
from fastapi.testclient import TestClient

import app.database as database
import app.routers.cv_builder as cv_builder
import app.services.rate_limit as rate_limit
from app.routers.auth import get_current_user
from main import app

CV = {
    "personal_info": {"full_name": "Jordan Ellis", "email": "jordan@example.com"},
    "summary": "Frontend developer.",
    "experience": [],
    "education": [],
    "skills": ["React"],
}


@pytest.fixture()
def db(monkeypatch):
    db = mongomock.MongoClient()["cvision_test"]
    monkeypatch.setattr(database, "_database", db)
    monkeypatch.setattr(rate_limit, "_indexes_ready", True)
    return db


@pytest.fixture()
def as_user(db):
    def login(user_id):
        app.dependency_overrides[get_current_user] = lambda: {"id": user_id, "email": f"{user_id}@example.com"}
    login("u1")
    yield login
    app.dependency_overrides.clear()


@pytest.fixture()
def client(as_user):
    return TestClient(app)


def create(client, **over):
    r = client.post("/api/cv/", json={"layout": "classic", "cv_name": "Main CV", "cv_data": CV, **over})
    assert r.status_code == 201, r.text
    return r.json()


def test_create_stores_layout_and_starts_at_version_1(client):
    cv = create(client)
    assert cv["layout"] == "classic" and cv["version"] == 1
    assert client.get(f"/api/cv/{cv['cv_id']}").json()["cv_name"] == "Main CV"


def test_unknown_layout_is_rejected(client):
    r = client.post("/api/cv/", json={"layout": "neon", "cv_data": CV})
    assert r.status_code == 422


def test_save_bumps_version(client):
    cv = create(client)
    r = client.put(f"/api/cv/{cv['cv_id']}", json={"layout": "swiss", "cv_name": "Main CV", "cv_data": CV, "version": 1})
    assert r.status_code == 200 and r.json()["version"] == 2 and r.json()["layout"] == "swiss"


def test_stale_save_is_refused_not_overwritten(client):
    cv = create(client)
    url = f"/api/cv/{cv['cv_id']}"
    # Tab A saves first (version 1 -> 2)...
    a = {**CV, "summary": "From tab A"}
    assert client.put(url, json={"cv_data": a, "version": 1}).status_code == 200
    # ...then tab B, which also opened version 1, tries to save.
    b = {**CV, "summary": "From tab B"}
    r = client.put(url, json={"cv_data": b, "version": 1})
    assert r.status_code == 409
    assert r.json()["reason"] == "conflict" and r.json()["current_version"] == 2
    assert client.get(url).json()["cv_data"]["summary"] == "From tab A"


def test_force_overwrites_after_a_conflict(client):
    cv = create(client)
    url = f"/api/cv/{cv['cv_id']}"
    client.put(url, json={"cv_data": {**CV, "summary": "A"}, "version": 1})
    r = client.put(url, json={"cv_data": {**CV, "summary": "B, kept on purpose"}, "version": 1, "force": True})
    assert r.status_code == 200 and r.json()["version"] == 3
    assert r.json()["cv_data"]["summary"] == "B, kept on purpose"


def test_cvs_saved_before_versions_existed_count_as_version_0(client, db):
    from datetime import datetime
    oid = db["cvs"].insert_one({"user_id": "u1", "template_id": "old", "cv_name": "Old", "cv_data": CV,
                                "created_at": datetime.utcnow(), "updated_at": datetime.utcnow()}).inserted_id
    got = client.get(f"/api/cv/{oid}").json()
    assert got["version"] == 0 and got["layout"] == "modern"
    assert client.put(f"/api/cv/{oid}", json={"cv_data": CV, "version": 0}).json()["version"] == 1


def test_rename_duplicate_and_delete(client):
    cv = create(client)
    url = f"/api/cv/{cv['cv_id']}"
    r = client.patch(url, json={"cv_name": "  For Lumen Health "})
    assert r.json()["cv_name"] == "For Lumen Health" and r.json()["version"] == 2

    copy = client.post(f"{url}/duplicate")
    assert copy.status_code == 201
    assert copy.json()["cv_name"] == "Copy of For Lumen Health" and copy.json()["layout"] == "classic"
    assert copy.json()["cv_id"] != cv["cv_id"] and copy.json()["version"] == 1

    assert client.delete(url).status_code == 204
    assert client.get(url).status_code == 404
    assert len(client.get("/api/cv/").json()) == 1


def test_other_users_cvs_are_invisible(client, as_user):
    cv = create(client)
    url = f"/api/cv/{cv['cv_id']}"
    as_user("intruder")
    assert client.get(url).status_code == 404
    assert client.put(url, json={"cv_data": CV, "version": 1, "force": True}).status_code == 404
    assert client.patch(url, json={"cv_name": "x"}).status_code == 404
    assert client.post(f"{url}/duplicate").status_code == 404
    assert client.delete(url).status_code == 404
    assert client.get("/api/cv/").json() == []


def test_bad_ids_are_404_not_500(client):
    assert client.get("/api/cv/not-an-id").status_code == 404


def test_pdf_returns_the_rendered_file(client, monkeypatch):
    seen = {}
    monkeypatch.setattr(cv_builder, "html_to_pdf", lambda html: seen.setdefault("html", html) and b"%PDF-1.7 fake")
    r = client.post("/api/cv/pdf", json={"html": "<p>Jordan &lt;3 React</p>", "file_name": "Jordan Ellis / CV"})
    assert r.status_code == 200 and r.content.startswith(b"%PDF")
    assert r.headers["content-disposition"] == 'attachment; filename="Jordan_Ellis__CV.pdf"'


def test_pdf_is_rate_limited_per_user(client, monkeypatch):
    monkeypatch.setattr(cv_builder, "html_to_pdf", lambda html: b"%PDF")
    for _ in range(cv_builder.PDF_PER_USER.hits):
        assert client.post("/api/cv/pdf", json={"html": "<p>x</p>"}).status_code == 200
    r = client.post("/api/cv/pdf", json={"html": "<p>x</p>"})
    assert r.status_code == 429 and "Retry-After" in r.headers


def test_old_template_endpoints_are_gone(client):
    assert client.get("/api/templates/").status_code == 404
