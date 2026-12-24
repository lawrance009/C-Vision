"""End-to-end /api/analysis/analyze with an in-memory DB and a fake AI reply."""

from datetime import datetime, timedelta

import mongomock
import pytest
from bson import ObjectId
from fastapi.testclient import TestClient

import app.database as database
import app.routers.analysis as analysis
from app.routers.auth import get_current_user
from main import app

UID = "0123456789abcdef01234567"

CV = "Jordan Ellis. Built a patient booking app in React, used daily by 40,000 people. Moved the codebase to TypeScript."


@pytest.fixture()
def client(monkeypatch):
    db = mongomock.MongoClient()["cvision_test"]
    monkeypatch.setattr(database, "_database", db)
    monkeypatch.setattr(analysis, "get_database", lambda: db)
    db["users"].insert_one({"_id": ObjectId(UID), "email": "x"})
    app.dependency_overrides[get_current_user] = lambda: {"id": UID, "email": "x"}
    rid = str(db["resumes"].insert_one({"user_id": UID, "file_name": "cv.pdf", "resume_text": CV, "created_at": datetime.utcnow() - timedelta(days=1)}).inserted_id)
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

    other = str(db["resumes"].insert_one({"user_id": UID, "file_name": "new.pdf", "resume_text": "x" * 80, "created_at": datetime.utcnow()}).inserted_id)
    assert c.get("/api/analysis/overview").json()["base_resume"]["resume_id"] == other  # newest wins
    assert c.put(f"/api/analysis/resumes/{rid}/base").status_code == 200
    assert c.get("/api/analysis/overview").json()["base_resume"]["resume_id"] == rid  # flagged wins


def test_learning_plan_and_recheck(client, monkeypatch):
    c, rid, db = client
    monkeypatch.setattr(analysis, "match_cv_to_job", fake_ai({"requirements": [
        {"requirement": "React", "skill": "React", "importance": "must", "status": "met", "evidence": "patient booking app in React"},
        {"requirement": "Kubernetes", "skill": "Kubernetes", "importance": "must", "status": "missing"},
    ]}))
    aid = c.post("/api/analysis/analyze", data={"resume_id": rid, "job_description_text": "React and Kubernetes."}).json()["analysis_id"]

    calls = []
    def fake_plan(job, gaps):
        calls.append(gaps)
        return {"plan": [{"skill": "Kubernetes", "what": "w", "why": "y", "steps": [{"type": "project", "text": "Deploy an app"}], "hours": 30, "proof": "p"}]}
    monkeypatch.setattr(analysis, "create_learning_plan", fake_plan)
    first = c.post(f"/api/analysis/{aid}/learning-plan").json()
    again = c.post(f"/api/analysis/{aid}/learning-plan").json()
    assert first["plan"][0]["hours"] == 30 and again["cached"] is True and calls == [["Kubernetes"]]

    new_cv = str(db["resumes"].insert_one({"user_id": UID, "file_name": "v2.pdf", "created_at": datetime.utcnow(),
        "resume_text": CV + " Deployed services on Kubernetes with Helm."}).inserted_id)
    monkeypatch.setattr(analysis, "match_cv_to_job", fake_ai({"requirements": [
        {"requirement": "React", "skill": "React", "importance": "must", "status": "met", "evidence": "patient booking app in React"},
        {"requirement": "Kubernetes", "skill": "Kubernetes", "importance": "must", "status": "met", "evidence": "Deployed services on Kubernetes"},
    ]}))
    r = c.post(f"/api/analysis/{aid}/recheck").json()  # base CV = newest upload
    assert r["verdict"] == "apply" and r["progress"]["improved"][0]["skill"] == "Kubernetes"
    assert r["progress"]["verdict_before"] == "learn"
    hist = c.get("/api/analysis/history").json()
    assert [h["analysis_id"] for h in hist] == [r["analysis_id"]]  # the old check is superseded
    assert c.get(f"/api/analysis/results/{aid}").json()["superseded_by"] == r["analysis_id"]


def test_optimized_cv_never_keeps_invented_skills(client, monkeypatch):
    c, rid, db = client
    monkeypatch.setattr(analysis, "match_cv_to_job", fake_ai({"requirements": [
        {"requirement": "React", "skill": "React", "importance": "must", "status": "met", "evidence": "patient booking app in React"},
        {"requirement": "Kubernetes", "skill": "Kubernetes", "importance": "must", "status": "missing"},
    ]}))
    aid = c.post("/api/analysis/analyze", data={"resume_id": rid, "job_description_text": "React and Kubernetes."}).json()["analysis_id"]
    tid = str(db["cv_templates"].insert_one({"name": "Modern", "category": "modern"}).inserted_id)
    monkeypatch.setattr(analysis, "create_optimized_cv_data", lambda cv, job, reqs: {
        "personal_info": {"full_name": "Jordan Ellis"},
        "summary": "React developer. Seasoned Kubernetes operator.",
        "experience": [{"job_title": "Dev", "company": "Northwind", "description": "Built a patient booking app in React.\nScaled Kubernetes clusters."}],
        "skills": ["React", "TypeScript", "Kubernetes"],
        "changes": [{"section": "Summary", "before": "", "after": "Seasoned Kubernetes operator.", "reason": "Kubernetes"},
                    {"section": "Experience", "before": "Built a patient booking app in React", "after": "Shipped a React booking app", "reason": "React"}],
    })
    r = c.post("/api/analysis/create-optimized-cv", data={"analysis_id": aid, "template_id": tid}).json()
    text = str(r["cv_data"])
    assert "Kubernetes" not in text
    assert r["cv_data"]["skills"] == ["React", "TypeScript"]
    assert r["optimization"]["removed_skills"] == ["Kubernetes"] and len(r["optimization"]["removed_sentences"]) == 2
    assert [ch["reason"] for ch in r["optimization"]["changes"]] == ["React"]
    assert c.get(f"/api/analysis/optimization/{r['cv_id']}").json()["changes"][0]["after"] == "Shipped a React booking app"
    assert c.get("/api/analysis/history").json()[0]["stage"] == "cv_ready"
