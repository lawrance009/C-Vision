"""
Analysis Routes
Handles resume upload, job description input, and AI analysis
"""

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, status, Form
from fastapi.responses import JSONResponse
from typing import Optional
from app.database import get_database
from app.routers.auth import get_current_user
from app.models import JobDescription, AnalysisResult, AnalysisStatus
from app.services import rate_limit
from app.services.account import account_exists
from app.services.rate_limit import Limit, RateLimited
from app.services.resume_parser import parse_resume
from app.services.ai_service import MODEL as AI_MODEL
from app.services.ai_service import AIServiceError, create_learning_plan, create_optimized_cv_data, match_cv_to_job
from app.services.matching import RULES_VERSION, AIMatch, build_result, explain
from app.services.next_steps import STAGES, next_steps, skills_to_learn
from app.services.honesty import banned_skills, guard_cv, verify_changes
from app.services.learning import LearnPlan, keep_asked, progress
from app.services.layouts import DEFAULT_LAYOUT, LAYOUT_KEYS
from app.models import CVData
from bson import ObjectId
from pymongo.errors import ConnectionFailure
from datetime import datetime
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, ValidationError
import logging

log = logging.getLogger("cvision.analysis")

router = APIRouter()

MAX_UPLOAD_BYTES = 5 * 1024 * 1024   # 5 MB is plenty for a CV
MAX_JOB_TEXT_CHARS = 15000           # keeps AI cost per request bounded


def _clean_list(value) -> list:
    """AI output sometimes has null or a string where a list belongs."""
    if isinstance(value, list):
        return [v for v in value if v not in (None, "")]
    if isinstance(value, str) and value.strip():
        return [value.strip()]
    return []


def _normalize_cv_data(raw: dict) -> dict:
    """Make AI-generated CV data fit the CVData model, so it can't break the CV list later."""
    info = raw.get("personal_info") if isinstance(raw.get("personal_info"), dict) else {}
    data = {
        "personal_info": {k: str(info.get(k) or "") for k in ("full_name", "email", "phone", "address", "linkedin", "website")},
        "summary": str(raw.get("summary") or ""),
        "experience": [e for e in _clean_list(raw.get("experience")) if isinstance(e, dict)],
        "education": [e for e in _clean_list(raw.get("education")) if isinstance(e, dict)],
        "skills": [str(x) for x in _clean_list(raw.get("skills"))],
        "certifications": [e for e in _clean_list(raw.get("certifications")) if isinstance(e, dict)],
        "projects": [e for e in _clean_list(raw.get("projects")) if isinstance(e, dict)],
        "languages": [e for e in _clean_list(raw.get("languages")) if isinstance(e, dict)],
    }
    return CVData(**data).model_dump()


# One person can't use up the whole month's AI budget (services/ai_budget.py) in an afternoon.
AI_PER_USER = Limit("ai-user", hits=30, seconds=24 * 60 * 60)


async def _ask_ai(user_id: str, call, *args) -> dict:
    """
    Run one blocking AI call in a worker thread, counted against the person's daily limit.
    Every AI answer is about to be saved, and the call can take a minute, so check the account
    still exists: if it was deleted meanwhile, saving would bring the person's data back.
    """
    def work():
        rate_limit.hit(AI_PER_USER, user_id)
        answer = call(*args)
        if not account_exists(user_id):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="This account was deleted.")
        return answer

    try:
        return await run_in_threadpool(work)
    except RateLimited as e:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"You've used today's {AI_PER_USER.hits} AI checks. Try again tomorrow.",
            headers={"Retry-After": str(e.retry_after)},
        )
    except AIServiceError as e:
        raise HTTPException(status_code=e.status, detail=str(e))


@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),
    make_base: bool = Form(False),
    current_user: dict = Depends(get_current_user)
):
    """
    Upload a resume file (PDF or DOCX)
    
    Args:
        file: Resume file (PDF or DOCX)
        current_user: Current authenticated user
        
    Returns:
        dict: Resume ID and extracted text
    """
    # Validate file type
    file_ext = file.filename.split(".")[-1].lower() if "." in file.filename else ""
    if file_ext not in ["pdf", "docx"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Upload your CV as a PDF or Word (.docx) file. Older .doc files need to be saved as .docx first."
        )
    
    try:
        # Read file content
        file_content = await file.read(MAX_UPLOAD_BYTES + 1)
        if len(file_content) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="That file is over 5 MB. Export a smaller PDF and try again."
            )
        
        # Parse resume text (CPU work: keep it off the event loop)
        resume_text = await run_in_threadpool(parse_resume, file_content, file_ext)
        
        if not resume_text or len(resume_text.strip()) < 50:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="We couldn't read any text in that file. If it's a scanned image, export it as a text PDF and try again."
            )
        
        # Save resume to database
        db = get_database()
        resumes_collection = db["resumes"]
        
        resume_doc = {
            "user_id": current_user["id"],
            "file_name": file.filename,
            "file_type": file_ext,
            "resume_text": resume_text,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }
        
        if make_base:
            resumes_collection.update_many({"user_id": current_user["id"]}, {"$set": {"is_base": False}})
            resume_doc["is_base"] = True
        result = resumes_collection.insert_one(resume_doc)
        resume_id = str(result.inserted_id)
        
        return {
            "resume_id": resume_id,
            "file_name": file.filename,
            "extracted_text_length": len(resume_text),
            "message": "Resume uploaded successfully"
        }
        
    except (HTTPException, ConnectionFailure):
        raise  # a database outage isn't a bad file: main.py answers it
    except Exception as e:
        log.warning("resume.parse_failed", extra={"ctx": {"file_type": file_ext, "error": type(e).__name__}})
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="We couldn't read that file. Check it opens normally, then try again."
        )


@router.post("/job-description")
async def create_job_description(
    job_description: JobDescription,
    current_user: dict = Depends(get_current_user)
):
    """
    Create a job description for analysis
    
    Args:
        job_description: Job description data
        current_user: Current authenticated user
        
    Returns:
        dict: Job description ID
    """
    db = get_database()
    job_descriptions_collection = db["job_descriptions"]
    
    job_doc = {
        "user_id": current_user["id"],
        "title": job_description.title,
        "description": job_description.description,
        "requirements": job_description.requirements or [],
        "company": job_description.company,
        "created_at": datetime.utcnow()
    }
    
    result = job_descriptions_collection.insert_one(job_doc)
    job_id = str(result.inserted_id)
    
    return {
        "job_description_id": job_id,
        "message": "Job description saved successfully"
    }


async def _run_check(user_id: str, resume_text: str, job_text: str) -> dict:
    """
    Matching engine v2: the AI reads, the code decides (app/services/matching.py).
    """
    try:
        match = AIMatch.model_validate(await _ask_ai(user_id, match_cv_to_job, resume_text, job_text))
    except ValidationError as e:
        log.warning("ai.match.invalid", extra={"ctx": {"errors": len(e.errors()), "first": e.errors()[0].get("type")}})
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI returned a result we couldn't check, so we're not showing a score. Try again.",
        )
    result = build_result(match, resume_text)
    log.info(
        "analysis.done",
        extra={"ctx": {
            "verdict": result["verdict"],
            "score": result["fit_score"],
            "requirements": len(result["requirements"]),
            "unverified_quotes": sum(1 for r in result["requirements"] if not r["verified"]),
        }},
    )
    return result


@router.post("/analyze")
async def analyze_resume(
    resume_id: str = Form(...),
    job_description_id: Optional[str] = Form(None),
    job_description_text: Optional[str] = Form(None),
    job_title: Optional[str] = Form(None),
    company: Optional[str] = Form(None),
    current_user: dict = Depends(get_current_user)
):
    """
    Analyze resume against job description using AI
    
    Args:
        resume_id: Resume ID to analyze
        job_description_id: Optional job description ID
        job_description_text: Optional job description text (if no ID provided)
        current_user: Current authenticated user
        
    Returns:
        dict: Analysis results
    """
    db = get_database()
    resumes_collection = db["resumes"]
    job_descriptions_collection = db["job_descriptions"]
    analyses_collection = db["analyses"]
    
    # Get resume
    try:
        resume = resumes_collection.find_one({
            "_id": ObjectId(resume_id),
            "user_id": current_user["id"]
        })
        
        if not resume:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Resume not found"
            )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid resume ID"
        )
    
    # Get job description
    job_description_text_final = ""
    job_description_id_final = job_description_id
    
    if job_description_id:
        try:
            job_desc = job_descriptions_collection.find_one({
                "_id": ObjectId(job_description_id),
                "user_id": current_user["id"]
            })
            if job_desc:
                job_description_text_final = job_desc["description"]
                if job_desc.get("requirements"):
                    job_description_text_final += "\n\nRequirements:\n" + "\n".join(job_desc["requirements"])
        except Exception:
            pass
    
    if not job_description_text_final and job_description_text:
        job_description_text_final = job_description_text
    
    # Add title and company to job description text if provided
    if job_title:
        job_description_text_final = f"Job Title: {job_title}\n\n{job_description_text_final}"
    if company:
        job_description_text_final = f"{job_description_text_final}\n\nCompany: {company}"
    
    if not job_description_text_final.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Paste the job description to check your CV against."
        )
    if len(job_description_text_final) > MAX_JOB_TEXT_CHARS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="That job description is very long. Paste just the role and its requirements."
        )
    
    analysis_result = await _run_check(current_user["id"], resume["resume_text"], job_description_text_final)

    job_title_final = (job_title or "").strip()[:200] or analysis_result.pop("detected_job_title", "") or None
    company_final = (company or "").strip()[:200] or analysis_result.pop("detected_company", "") or None
    analysis_result.pop("detected_job_title", None)
    analysis_result.pop("detected_company", None)

    # Save analysis to database
    analysis_doc = {
        "user_id": current_user["id"],
        "resume_id": resume_id,
        "job_description_id": job_description_id_final,
        "job_description_text": job_description_text_final,  # Store for later use
        "job_title": job_title_final,
        "company": company_final,
        "resume_file_name": resume.get("file_name"),
        **analysis_result,
        "engine": "v2",
        "ai_model": AI_MODEL,
        "rules_version": RULES_VERSION,
        "stage": "checked",
        "status": AnalysisStatus.COMPLETED.value,
        "created_at": datetime.utcnow()
    }
    
    result = analyses_collection.insert_one(analysis_doc)
    analysis_id = str(result.inserted_id)
    
    return {
        "analysis_id": analysis_id,
        "resume_id": resume_id,
        "job_description_id": job_description_id_final,
        "job_title": job_title_final,
        "company": company_final,
        **analysis_result,
        **_provenance(analysis_doc),
    }


@router.get("/results/{analysis_id}")
async def get_analysis_result(
    analysis_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Get analysis results by ID
    
    Args:
        analysis_id: Analysis ID
        current_user: Current authenticated user
        
    Returns:
        dict: Analysis results
    """
    db = get_database()
    analyses_collection = db["analyses"]
    
    try:
        analysis = analyses_collection.find_one({
            "_id": ObjectId(analysis_id),
            "user_id": current_user["id"]
        })
        
        if not analysis:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Analysis not found"
            )
        
        return {
            "analysis_id": str(analysis["_id"]),
            "resume_id": analysis["resume_id"],
            "job_description_id": analysis.get("job_description_id"),
            "fit_score": analysis["fit_score"],
            "strengths": analysis["strengths"],
            "weaknesses": analysis["weaknesses"],
            "missing_keywords": analysis["missing_keywords"],
            "recommendations": analysis["recommendations"],
            "detailed_analysis": analysis.get("detailed_analysis", {}),
            "semantic_analysis": analysis.get("semantic_analysis", {}),
            "verdict": analysis.get("verdict"),
            "requirements": analysis.get("requirements", []),
            "score_breakdown": analysis.get("score_breakdown"),
            "gaps": analysis.get("gaps", []),
            "progress": analysis.get("progress"),
            "can_recheck": bool((analysis.get("job_description_text") or "").strip()),
            "previous_id": analysis.get("previous_id"),
            "superseded_by": analysis.get("superseded_by"),
            "learning_plan": analysis.get("learning_plan"),
            **_provenance(analysis),
            "stage": analysis.get("stage", "checked"),
            "status": analysis["status"],
            "job_title": analysis.get("job_title"),
            "company": analysis.get("company"),
            "resume_file_name": analysis.get("resume_file_name"),
            "created_at": analysis["created_at"].isoformat()
        }
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="That check could not be found."
        )


def _provenance(analysis: dict) -> dict:
    """
    Explainable AI: why this verdict, the score math, what would change it, and who
    decided what. Rebuilt from the stored checklist on every read, so it always
    matches the rules and older checks get it too.
    """
    reqs = analysis.get("requirements") or []
    version = analysis.get("rules_version") or ("2" if analysis.get("engine") == "v2" else None)
    # Only explain checks decided by today's rules: re-running old checks through new
    # weights would explain a decision that was never made.
    faithful = bool(reqs) and version == RULES_VERSION
    return {
        "explanation": explain(reqs) if faithful else None,
        "ai_model": analysis.get("ai_model"),
        "rules_version": version,
    }


def _history_item(analysis: dict) -> dict:
    reqs = analysis.get("requirements", [])
    return {
        "analysis_id": str(analysis["_id"]),
        "resume_id": analysis["resume_id"],
        "job_description_id": analysis.get("job_description_id"),
        "fit_score": analysis["fit_score"],
        "verdict": analysis.get("verdict"),
        "stage": analysis.get("stage", "checked"),
        "gaps": analysis.get("gaps", []),
        # Skill and status only (no evidence text) for the overview.
        "skills": [{"skill": r.get("skill"), "status": r.get("status"), "importance": r.get("importance")} for r in reqs],
        "requirements_total": len(reqs),
        "requirements_met": sum(1 for r in reqs if r.get("status") == "met"),
        "musts_total": sum(1 for r in reqs if r.get("importance") == "must"),
        "musts_met": sum(1 for r in reqs if r.get("importance") == "must" and r.get("status") == "met"),
        "status": analysis["status"],
        "job_title": analysis.get("job_title"),
        "company": analysis.get("company"),
        "resume_file_name": analysis.get("resume_file_name"),
        "created_at": analysis["created_at"].isoformat(),
        "updated_at": (analysis.get("stage_updated_at") or analysis["created_at"]).isoformat(),
    }


def _history(user_id: str, limit: int = 100) -> list:
    db = get_database()
    cursor = db["analyses"].find({"user_id": user_id, "superseded_by": {"$exists": False}}).sort("created_at", -1).limit(limit)
    return [_history_item(a) for a in cursor]


@router.get("/history")
async def get_analysis_history(current_user: dict = Depends(get_current_user)):
    """All checks for the current user, newest first."""
    return _history(current_user["id"])


class StageUpdate(BaseModel):
    stage: str


@router.patch("/{analysis_id}/stage")
async def set_stage(analysis_id: str, body: StageUpdate, current_user: dict = Depends(get_current_user)):
    """Move a job along: checked, cv_ready, applied, interview, offer, closed."""
    if body.stage not in STAGES:
        raise HTTPException(status_code=400, detail="That isn't a stage CVision knows.")
    try:
        oid = ObjectId(analysis_id)
    except Exception:
        raise HTTPException(status_code=404, detail="That check could not be found.")
    res = get_database()["analyses"].update_one(
        {"_id": oid, "user_id": current_user["id"]},
        {"$set": {"stage": body.stage, "stage_updated_at": datetime.utcnow()}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="That check could not be found.")
    log.info("analysis.stage", extra={"ctx": {"stage": body.stage}})
    return {"analysis_id": analysis_id, "stage": body.stage}


def _resumes(user_id: str) -> list:
    db = get_database()
    docs = list(db["resumes"].find({"user_id": user_id}).sort("created_at", -1).limit(20))
    flagged = next((d for d in docs if d.get("is_base")), None)
    base_id = (flagged or (docs[0] if docs else {})).get("_id")
    out = []
    for d in docs:
        rid = str(d["_id"])
        out.append({
            "resume_id": rid,
            "file_name": d.get("file_name"),
            "created_at": d["created_at"].isoformat() if d.get("created_at") else None,
            "is_base": d["_id"] == base_id,
            "checks": db["analyses"].count_documents({"user_id": user_id, "resume_id": rid}),
            # The top of the CV, for the page thumbnail. The user's own text.
            "preview": (d.get("resume_text") or "")[:900],
        })
    return out


@router.get("/resumes")
async def list_resumes(current_user: dict = Depends(get_current_user)):
    """Uploaded CVs, newest first. The base CV is the one flagged, else the newest."""
    return _resumes(current_user["id"])


@router.put("/resumes/{resume_id}/base")
async def set_base_resume(resume_id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    try:
        oid = ObjectId(resume_id)
    except Exception:
        raise HTTPException(status_code=404, detail="That CV could not be found.")
    if not db["resumes"].find_one({"_id": oid, "user_id": current_user["id"]}):
        raise HTTPException(status_code=404, detail="That CV could not be found.")
    db["resumes"].update_many({"user_id": current_user["id"]}, {"$set": {"is_base": False}})
    db["resumes"].update_one({"_id": oid}, {"$set": {"is_base": True}})
    return {"resume_id": resume_id, "is_base": True}


@router.get("/overview")
async def overview(current_user: dict = Depends(get_current_user)):
    """Everything the overview needs in one call; the rules live in services/next_steps.py."""
    checks = _history(current_user["id"])
    resumes = _resumes(current_user["id"])
    return {
        "checks": checks,
        "next_steps": next_steps(checks),
        "skills_to_learn": skills_to_learn(checks),
        "base_resume": next((r for r in resumes if r["is_base"]), None),
    }


@router.post("/create-optimized-cv")
async def create_optimized_cv(
    analysis_id: str = Form(...),
    layout: str = Form(DEFAULT_LAYOUT),
    current_user: dict = Depends(get_current_user)
):
    """
    Create an optimized CV from analysis results
    
    Args:
        analysis_id: Analysis ID to create CV from
        layout: Which CV layout to use (modern, classic, sidebar, swiss)
        current_user: Current authenticated user
        
    Returns:
        dict: Created CV with optimized data
    """
    db = get_database()
    analyses_collection = db["analyses"]
    resumes_collection = db["resumes"]
    job_descriptions_collection = db["job_descriptions"]
    cvs_collection = db["cvs"]
    if layout not in LAYOUT_KEYS:
        raise HTTPException(status_code=422, detail="Unknown CV layout.")
    
    # Get analysis
    try:
        analysis = analyses_collection.find_one({
            "_id": ObjectId(analysis_id),
            "user_id": current_user["id"]
        })
        
        if not analysis:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Analysis not found"
            )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid analysis ID"
        )
    
    # Get resume
    try:
        resume = resumes_collection.find_one({
            "_id": ObjectId(analysis["resume_id"]),
            "user_id": current_user["id"]
        })
        
        if not resume:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Resume not found"
            )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid resume ID"
        )
    
    # Get job description - prefer stored text, fallback to DB lookup
    job_description_text = analysis.get("job_description_text", "")
    
    if not job_description_text and analysis.get("job_description_id"):
        try:
            job_desc = job_descriptions_collection.find_one({
                "_id": ObjectId(analysis["job_description_id"]),
                "user_id": current_user["id"]
            })
            if job_desc:
                job_description_text = job_desc["description"]
                if job_desc.get("requirements"):
                    job_description_text += "\n\nRequirements:\n" + "\n".join(job_desc["requirements"])
        except Exception:
            pass
    
    # If still no job description, use a generic prompt
    if not job_description_text:
        job_description_text = "Job requirements based on analysis"
    
    # Tailor with the checklist, then enforce honesty in code (services/honesty.py).
    requirements = analysis.get("requirements", [])
    raw = await _ask_ai(current_user["id"], create_optimized_cv_data, resume["resume_text"], job_description_text, requirements)
    try:
        changes = verify_changes(raw.get("changes"), resume["resume_text"], banned_skills(resume["resume_text"], requirements))
        guarded, report = guard_cv(_normalize_cv_data(raw), resume["resume_text"], requirements)
        optimized_cv_data = _normalize_cv_data(guarded)
    except Exception as e:
        log.warning("ai.optimize.invalid", extra={"ctx": {"error": type(e).__name__}})
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI returned a CV we couldn't use. Try again."
        )
    optimization = {"analysis_id": analysis_id, "changes": changes, **report}
    log.info("optimize.done", extra={"ctx": {
        "changes": len(changes),
        "removed_skills": len(report["removed_skills"]),
        "removed_sentences": len(report["removed_sentences"]),
    }})

    # Create CV document
    cv_doc = {
        "user_id": current_user["id"],
        "layout": layout,
        "version": 1,
        "cv_name": f"{optimized_cv_data['personal_info']['full_name'] or 'My CV'} for {analysis.get('job_title') or 'this job'}",
        "cv_data": optimized_cv_data,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
        "source_analysis_id": analysis_id,
        "source_resume_id": analysis["resume_id"],
        "optimization": optimization,
    }
    
    result = cvs_collection.insert_one(cv_doc)
    cv_id = str(result.inserted_id)
    if analysis.get("stage", "checked") == "checked":
        analyses_collection.update_one(
            {"_id": analysis["_id"]}, {"$set": {"stage": "cv_ready", "stage_updated_at": datetime.utcnow()}}
        )
    
    return {
        "cv_id": cv_id,
        "layout": layout,
        "cv_data": optimized_cv_data,
        "optimization": optimization,
        "message": "Optimized CV created successfully"
    }



def _own_analysis(analysis_id: str, user_id: str) -> dict:
    try:
        oid = ObjectId(analysis_id)
    except Exception:
        raise HTTPException(status_code=404, detail="That check could not be found.")
    a = get_database()["analyses"].find_one({"_id": oid, "user_id": user_id})
    if not a:
        raise HTTPException(status_code=404, detail="That check could not be found.")
    return a


@router.get("/optimization/{cv_id}")
async def get_optimization(cv_id: str, current_user: dict = Depends(get_current_user)):
    """What the optimizer changed in a tailored CV, and what the honesty guard removed."""
    try:
        oid = ObjectId(cv_id)
    except Exception:
        raise HTTPException(status_code=404, detail="That CV could not be found.")
    cv = get_database()["cvs"].find_one({"_id": oid, "user_id": current_user["id"]}, {"optimization": 1, "cv_name": 1})
    if not cv:
        raise HTTPException(status_code=404, detail="That CV could not be found.")
    return cv.get("optimization") or None


@router.post("/{analysis_id}/learning-plan")
async def learning_plan(analysis_id: str, current_user: dict = Depends(get_current_user)):
    """A plan for each missing must-have. Made once, then saved with the check."""
    a = _own_analysis(analysis_id, current_user["id"])
    if a.get("learning_plan"):
        return {"plan": a["learning_plan"], "cached": True}
    gaps = [r["skill"] for r in a.get("requirements", []) if r.get("importance") == "must" and r.get("status") == "missing"]
    if not gaps:
        return {"plan": [], "cached": False}
    try:
        raw = await _ask_ai(current_user["id"], create_learning_plan, a.get("job_description_text", ""), gaps)
        plan = keep_asked(LearnPlan.model_validate(raw), gaps)
    except ValidationError:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="The AI returned a plan we couldn't use. Try again.")
    if not plan:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="The AI returned a plan we couldn't use. Try again.")
    get_database()["analyses"].update_one({"_id": a["_id"]}, {"$set": {"learning_plan": plan}})
    log.info("learn.done", extra={"ctx": {"skills": len(plan)}})
    return {"plan": plan, "cached": False}


class RecheckBody(BaseModel):
    resume_id: Optional[str] = None


@router.post("/{analysis_id}/recheck")
async def recheck(
    analysis_id: str,
    body: Optional[RecheckBody] = None,
    current_user: dict = Depends(get_current_user),
):
    """Check the same job again with an updated CV (the base CV by default) and show what moved."""
    prev = _own_analysis(analysis_id, current_user["id"])
    resume_id = body.resume_id if body else None
    if not resume_id:
        base = next((r for r in _resumes(current_user["id"]) if r["is_base"]), None)
        resume_id = base["resume_id"] if base else prev["resume_id"]
    try:
        resume = get_database()["resumes"].find_one({"_id": ObjectId(resume_id), "user_id": current_user["id"]})
    except Exception:
        resume = None
    if not resume:
        raise HTTPException(status_code=404, detail="That CV could not be found.")
    job_text = prev.get("job_description_text") or ""
    if not job_text.strip():
        raise HTTPException(status_code=400, detail="This check has no saved job description to check against.")

    result = await _run_check(current_user["id"], resume["resume_text"], job_text)
    result.pop("detected_job_title", None)
    result.pop("detected_company", None)
    moved = {
        **progress(prev.get("requirements", []), result["requirements"]),
        "score_before": prev.get("fit_score"),
        "score_after": result["fit_score"],
        "verdict_before": prev.get("verdict"),
    }
    doc = {
        "user_id": current_user["id"],
        "resume_id": resume_id,
        "job_description_id": prev.get("job_description_id"),
        "job_description_text": job_text,
        "job_title": prev.get("job_title"),
        "company": prev.get("company"),
        "resume_file_name": resume.get("file_name"),
        **result,
        "engine": "v2",
        "ai_model": AI_MODEL,
        "rules_version": RULES_VERSION,
        "stage": prev.get("stage", "checked"),
        "previous_id": analysis_id,
        "progress": moved,
        "status": AnalysisStatus.COMPLETED.value,
        "created_at": datetime.utcnow(),
    }
    new_id = str(get_database()["analyses"].insert_one(doc).inserted_id)
    # The old check is superseded: keep it, but out of the active list.
    get_database()["analyses"].update_one({"_id": prev["_id"]}, {"$set": {"stage": "closed", "superseded_by": new_id}})
    log.info("recheck.done", extra={"ctx": {"improved": len(moved["improved"]), "worse": len(moved["worse"])}})
    return {"analysis_id": new_id, "job_title": doc["job_title"], "company": doc["company"], "progress": moved, **result, **_provenance(doc)}
