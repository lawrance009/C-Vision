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
from app.services.resume_parser import parse_resume
from app.services.ai_service import analyze_resume_job_fit, create_optimized_cv_data
from bson import ObjectId
from datetime import datetime
import os

router = APIRouter()

# Directory to store uploaded resumes
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)


@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),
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
    if file_ext not in ["pdf", "docx", "doc"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file type. Please upload PDF or DOCX file."
        )
    
    try:
        # Read file content
        file_content = await file.read()
        
        # Parse resume text
        resume_text = parse_resume(file_content, file_ext)
        
        if not resume_text or len(resume_text.strip()) < 50:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Could not extract text from resume. Please ensure the file is not corrupted."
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
        
        result = resumes_collection.insert_one(resume_doc)
        resume_id = str(result.inserted_id)
        
        return {
            "resume_id": resume_id,
            "file_name": file.filename,
            "extracted_text_length": len(resume_text),
            "message": "Resume uploaded successfully"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing resume: {str(e)}"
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
    
    if not job_description_text_final:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Job description is required"
        )
    
    # Perform AI analysis
    try:
        analysis_result = analyze_resume_job_fit(
            resume["resume_text"],
            job_description_text_final
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error during analysis: {str(e)}"
        )
    
    # Save analysis to database
    analysis_doc = {
        "user_id": current_user["id"],
        "resume_id": resume_id,
        "job_description_id": job_description_id_final,
        "job_description_text": job_description_text_final,  # Store for later use
        "fit_score": float(analysis_result.get("fit_score", 0)),
        "strengths": analysis_result.get("strengths", []),
        "weaknesses": analysis_result.get("weaknesses", []),
        "missing_keywords": analysis_result.get("missing_keywords", []),
        "recommendations": analysis_result.get("recommendations", []),
        "detailed_analysis": analysis_result.get("detailed_analysis", {}),
        "semantic_analysis": analysis_result.get("semantic_analysis", {}),
        "status": AnalysisStatus.COMPLETED,
        "created_at": datetime.utcnow()
    }
    
    result = analyses_collection.insert_one(analysis_doc)
    analysis_id = str(result.inserted_id)
    
    return {
        "analysis_id": analysis_id,
        "resume_id": resume_id,
        "job_description_id": job_description_id_final,
        **analysis_result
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
            "status": analysis["status"],
            "created_at": analysis["created_at"].isoformat()
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid analysis ID: {str(e)}"
        )


@router.get("/history")
async def get_analysis_history(
    current_user: dict = Depends(get_current_user)
):
    """
    Get all analyses for the current user
    
    Args:
        current_user: Current authenticated user
        
    Returns:
        list: List of analyses
    """
    db = get_database()
    analyses_collection = db["analyses"]
    
    analyses = list(analyses_collection.find({
        "user_id": current_user["id"]
    }).sort("created_at", -1).limit(20))
    
    result = []
    for analysis in analyses:
        result.append({
            "analysis_id": str(analysis["_id"]),
            "resume_id": analysis["resume_id"],
            "job_description_id": analysis.get("job_description_id"),
            "fit_score": analysis["fit_score"],
            "status": analysis["status"],
            "created_at": analysis["created_at"].isoformat()
        })
    
    return result


@router.post("/create-optimized-cv")
async def create_optimized_cv(
    analysis_id: str = Form(...),
    template_id: str = Form(...),
    current_user: dict = Depends(get_current_user)
):
    """
    Create an optimized CV from analysis results
    
    Args:
        analysis_id: Analysis ID to create CV from
        template_id: Template ID to use for the CV
        current_user: Current authenticated user
        
    Returns:
        dict: Created CV with optimized data
    """
    db = get_database()
    analyses_collection = db["analyses"]
    resumes_collection = db["resumes"]
    job_descriptions_collection = db["job_descriptions"]
    cvs_collection = db["cvs"]
    templates_collection = db["cv_templates"]
    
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
    
    # Verify template exists
    try:
        template = templates_collection.find_one({"_id": ObjectId(template_id)})
        if not template:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found"
            )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid template ID"
        )
    
    # Create optimized CV data using AI
    try:
        optimized_cv_data = create_optimized_cv_data(
            resume["resume_text"],
            job_description_text
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error creating optimized CV: {str(e)}"
        )
    
    # Create CV document
    cv_doc = {
        "user_id": current_user["id"],
        "template_id": template_id,
        "cv_name": f"Optimized CV - {optimized_cv_data.get('personal_info', {}).get('full_name', 'My CV')}",
        "cv_data": optimized_cv_data,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
        "source_analysis_id": analysis_id,
        "source_resume_id": analysis["resume_id"]
    }
    
    result = cvs_collection.insert_one(cv_doc)
    cv_id = str(result.inserted_id)
    
    return {
        "cv_id": cv_id,
        "template_id": template_id,
        "cv_data": optimized_cv_data,
        "message": "Optimized CV created successfully"
    }

