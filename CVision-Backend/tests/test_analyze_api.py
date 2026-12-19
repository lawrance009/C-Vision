"""End-to-end /api/analysis/analyze with an in-memory DB and a fake AI reply."""

from datetime import datetime, timedelta

import mongomock
import pytest
from fastapi.testclient import TestClient

import app.database as database
import app.routers.analysis as analysis
from app.routers.auth import get_current_user
from main import app

CV = "Jordan Ellis. Built a patient booking app in React, used daily by 40,000 people. Moved the codebase to TypeScript."


@pytest.fixture()
def client(monkeypatch):
    db = mongomock.MongoClient()["cvision_test"]
    monkeypatch.setattr(database, "_database", db)
    monkeypatch.setattr(analysis, "get_database", lambda: db)
    app.dependency_overrides[get_current_user] = lambda: {"id": "u1", "email": "x"}
    rid = str(db["resumes"].insert_one({"user_id": "u1", "file_name": "cv.pdf", "resume_text": CV, "created_at": datetime.utcnow() - timedelta(days=1)}).inserted_id)
    yield TestClient(app), rid, db
    app.dependency_overrides.clear()


def fake_ai(reply):
    return lambda cv, job: reply


def test_analyze_applies_rules_and_saves(client, monkeypatch):
    c, rid, db = client
    monkeypatch.setattr(analysis, "match_cv_to_job", fake_ai({
        "job_title": "Frontend Engineer", "company": "Lumen Health",
        "requirements": [
            {"requirement": "React", "skill": "React", "importance": "must", "status": "met", "evidence": "patient booking app in React"},
            {"requirement": "Kubernetes", "skill": "Kubernetes", "importance": "must", "status": "met", "evidence": "ran Kubernetes in production"},
        ],
        "summary": "Close.", "recommendations": ["Learn Kubernetes basics"],
    }))
    r = c.post("/api/analysis/analyze", data={"resume_id": rid, "job_description_text": "React and Kubernetes required."}, headers={"X-Request-ID": "test-req-0001"})
    assert r.status_code == 200, r.text
    assert r.headers["X-Request-ID"] == "test-req-0001"
    body = r.json()
    # The AI claimed Kubernetes was met, but the quote isn't in the CV: the code overrules it.
    assert body["verdict"] == "learn" and body["gaps"] == ["Kubernetes"]
    assert body["fit_score"] == 50.0 and body["job_title"] == "Frontend Engineer"
    saved = c.get(f"/api/analysis/results/{body['analysis_id']}").json()
    assert saved["verdict"] == "learn" and len(saved["requirements"]) == 2
    hist = c.get("/api/analysis/history").json()
    assert hist[0]["requirements_met"] == 1 and hist[0]["requirements_total"] == 2
    assert {"skill": "Kubernetes", "status": "missing", "importance": "must"} in hist[0]["skills"]


def test_unusable_ai_reply_is_an_error_not_a_score(client, monkeypatch):
    c, rid, db = client
    monkeypatch.setattr(analysis, "match_cv_to_job", fake_ai({"fit_score": 88}))
    r = c.post("/api/analysis/analyze", data={"resume_id": rid, "job_description_text": "React required."})
    assert r.status_code == 502 and "not showing a score" in r.json()["detail"]
    assert db["analyses"].count_documents({}) == 0


def test_every_response_gets_a_request_id(client):
    c, _, _ = client
    r = c.get("/api/health", headers={"X-Request-ID": "bad id with spaces"})
    assert len(r.headers["X-Request-ID"]) == 12


def test_stage_base_cv_and_overview(client, monkeypatch):
    c, rid, db = client
    monkeypatch.setattr(analysis, "match_cv_to_job", fake_ai({
        "requirements": [{"requirement": "React", "skill": "React", "importance": "must", "status": "met", "evidence": "patient booking app in React"}],
    }))
    aid = c.post("/api/analysis/analyze", data={"resume_id": rid, "job_description_text": "React required."}).json()["analysis_id"]

    ov = c.get("/api/analysis/overview").json()
    assert ov["next_steps"][0]["kind"] == "apply" and ov["checks"][0]["stage"] == "checked"
    assert ov["base_resume"]["resume_id"] == rid and ov["base_resume"]["checks"] == 1

    assert c.patch(f"/api/analysis/{aid}/stage", json={"stage": "applied"}).status_code == 200
    assert c.patch(f"/api/analysis/{aid}/stage", json={"stage": "hired!"}).status_code == 400
    assert c.patch("/api/analysis/000000000000000000000000/stage", json={"stage": "applied"}).status_code == 404
    ov = c.get("/api/analysis/overview").json()
    assert ov["checks"][0]["stage"] == "applied" and ov["next_steps"][0]["kind"] == "check"

    other = str(db["resumes"].insert_one({"user_id": "u1", "file_name": "new.pdf", "resume_text": "x" * 80, "created_at": datetime.utcnow()}).inserted_id)
    assert c.get("/api/analysis/overview").json()["base_resume"]["resume_id"] == other  # newest wins
    assert c.put(f"/api/analysis/resumes/{rid}/base").status_code == 200
    assert c.get("/api/analysis/overview").json()["base_resume"]["resume_id"] == rid  # flagged wins
