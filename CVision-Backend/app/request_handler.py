"""
================================================================================
RESUME ANALYSIS REQUEST HANDLING - ALL IN ONE FILE
================================================================================
This file contains all request handling logic for resume analysis endpoints.
It consolidates:
- Request validation and parsing
- File upload handling
- Database operations
- Response formatting
- Error handling
- Authentication integration

File Location: CVision-Backend/app/request_handler.py
================================================================================
"""

# ============================================================================
# IMPORTS
# ============================================================================

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, status, Form
from fastapi.responses import JSONResponse
from typing import Optional, Dict, List
from pydantic import BaseModel, EmailStr
from datetime import datetime
from enum import Enum
from bson import ObjectId
import os

# ============================================================================
# DATA MODELS
# ============================================================================

class AnalysisStatus(str, Enum):
    """Status of resume analysis"""
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class JobDescription(BaseModel):
    """Model for job description input"""
    title: str
    description: str
    requirements: Optional[List[str]] = None
    company: Optional[str] = None


class AnalysisResult(BaseModel):
    """Model for analysis results"""
    resume_id: str
    job_description_id: Optional[str] = None
    fit_score: float  # 0-100
    strengths: List[str]
    weaknesses: List[str]
    missing_keywords: List[str]
    recommendations: List[str]
    semantic_analysis: Optional[Dict] = None
    status: AnalysisStatus
    created_at: datetime


# ============================================================================
# CONFIGURATION
# ============================================================================

router = APIRouter()
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Maximum file size (10MB)
MAX_FILE_SIZE = 10 * 1024 * 1024

# Allowed file types
ALLOWED_FILE_TYPES = ["pdf", "docx", "doc"]

# Minimum text length for valid resume
MIN_RESUME_TEXT_LENGTH = 50


# ============================================================================
# DATABASE HELPER
# ============================================================================

def get_database():
    """Get MongoDB database connection"""
    from pymongo import MongoClient
    from dotenv import load_dotenv
    import os
    
    load_dotenv()
    MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    DATABASE_NAME = os.getenv("DATABASE_NAME", "cvision_db")
    
    client = MongoClient(MONGODB_URI)
    return client[DATABASE_NAME]


# ============================================================================
# AUTHENTICATION HELPER
# ============================================================================

async def get_current_user(credentials=None):
    """
    Get current authenticated user.
    Note: In production, this would import from app.routers.auth
    This is a placeholder showing the expected structure.
    """
    # Would normally be: from app.routers.auth import get_current_user
    # For this file, showing the expected dependency structure
    pass


# ============================================================================
# REQUEST VALIDATION FUNCTIONS
# ============================================================================

def validate_file_type(filename: str) -> str:
    """
    Validate and extract file type from filename.
    
    Args:
        filename: Name of uploaded file
        
    Returns:
        str: File extension (pdf, docx, or doc)
        
    Raises:
        HTTPException: If file type is invalid
    """
    if not filename or "." not in filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid filename. File must have an extension."
        )
    
    file_ext = filename.split(".")[-1].lower()
    
    if file_ext not in ALLOWED_FILE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid file type. Allowed types: {', '.join(ALLOWED_FILE_TYPES)}"
        )
    
    return file_ext


def validate_file_size(file_content: bytes) -> None:
    """
    Validate file size.
    
    Args:
        file_content: File content as bytes
        
    Raises:
        HTTPException: If file is too large
    """
    if len(file_content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size is {MAX_FILE_SIZE / (1024*1024):.1f}MB"
        )


def validate_resume_text(resume_text: str) -> None:
    """
    Validate extracted resume text.
    
    Args:
        resume_text: Extracted text from resume
        
    Raises:
        HTTPException: If text is too short or empty
    """
    if not resume_text or len(resume_text.strip()) < MIN_RESUME_TEXT_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract sufficient text from resume. Please ensure the file is not corrupted or password-protected."
        )


def validate_object_id(id_string: str, entity_name: str = "Entity") -> ObjectId:
    """
    Validate and convert string ID to ObjectId.
    
    Args:
        id_string: String ID to validate
        entity_name: Name of entity for error messages
        
    Returns:
        ObjectId: Valid MongoDB ObjectId
        
    Raises:
        HTTPException: If ID is invalid
    """
    try:
        return ObjectId(id_string)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {entity_name.lower()} ID format"
        )


def validate_job_description(
    job_description_id: Optional[str],
    job_description_text: Optional[str]
) -> str:
    """
    Validate that at least one job description source is provided.
    
    Args:
        job_description_id: Optional job description ID
        job_description_text: Optional job description text
        
    Returns:
        str: Final job description text
        
    Raises:
        HTTPException: If no job description is provided
    """
    if not job_description_id and not job_description_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Job description is required. Provide either job_description_id or job_description_text."
        )
    
    return job_description_text or ""


# ============================================================================
# DATABASE OPERATION FUNCTIONS
# ============================================================================

def get_resume_from_db(resume_id: str, user_id: str) -> Dict:
    """
    Retrieve resume from database with user validation.
    
    Args:
        resume_id: Resume ID
        user_id: Current user ID
        
    Returns:
        dict: Resume document
        
    Raises:
        HTTPException: If resume not found or access denied
    """
    db = get_database()
    resumes_collection = db["resumes"]
    
    try:
        resume_object_id = validate_object_id(resume_id, "Resume")
        resume = resumes_collection.find_one({
            "_id": resume_object_id,
            "user_id": user_id
        })
        
        if not resume:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Resume not found or access denied"
            )
        
        return resume
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error retrieving resume: {str(e)}"
        )


def get_job_description_from_db(job_description_id: str, user_id: str) -> Optional[Dict]:
    """
    Retrieve job description from database.
    
    Args:
        job_description_id: Job description ID
        user_id: Current user ID
        
    Returns:
        dict: Job description document or None if not found
    """
    db = get_database()
    job_descriptions_collection = db["job_descriptions"]
    
    try:
        job_object_id = validate_object_id(job_description_id, "Job Description")
        job_desc = job_descriptions_collection.find_one({
            "_id": job_object_id,
            "user_id": user_id
        })
        return job_desc
    except Exception:
        return None


def save_resume_to_db(
    user_id: str,
    filename: str,
    file_type: str,
    resume_text: str
) -> str:
    """
    Save resume to database.
    
    Args:
        user_id: User ID
        filename: Original filename
        file_type: File extension
        resume_text: Extracted text
        
    Returns:
        str: Resume ID
    """
    db = get_database()
    resumes_collection = db["resumes"]
    
    resume_doc = {
        "user_id": user_id,
        "file_name": filename,
        "file_type": file_type,
        "resume_text": resume_text,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    result = resumes_collection.insert_one(resume_doc)
    return str(result.inserted_id)


def save_job_description_to_db(
    user_id: str,
    job_description: JobDescription
) -> str:
    """
    Save job description to database.
    
    Args:
        user_id: User ID
        job_description: Job description data
        
    Returns:
        str: Job description ID
    """
    db = get_database()
    job_descriptions_collection = db["job_descriptions"]
    
    job_doc = {
        "user_id": user_id,
        "title": job_description.title,
        "description": job_description.description,
        "requirements": job_description.requirements or [],
        "company": job_description.company,
        "created_at": datetime.utcnow()
    }
    
    result = job_descriptions_collection.insert_one(job_doc)
    return str(result.inserted_id)


def save_analysis_to_db(
    user_id: str,
    resume_id: str,
    job_description_id: Optional[str],
    job_description_text: str,
    analysis_result: Dict
) -> str:
    """
    Save analysis results to database.
    
    Args:
        user_id: User ID
        resume_id: Resume ID
        job_description_id: Optional job description ID
        job_description_text: Job description text
        analysis_result: AI analysis results
        
    Returns:
        str: Analysis ID
    """
    db = get_database()
    analyses_collection = db["analyses"]
    
    analysis_doc = {
        "user_id": user_id,
        "resume_id": resume_id,
        "job_description_id": job_description_id,
        "job_description_text": job_description_text,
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
    return str(result.inserted_id)


def get_analysis_from_db(analysis_id: str, user_id: str) -> Dict:
    """
    Retrieve analysis from database.
    
    Args:
        analysis_id: Analysis ID
        user_id: Current user ID
        
    Returns:
        dict: Analysis document
        
    Raises:
        HTTPException: If analysis not found
    """
    db = get_database()
    analyses_collection = db["analyses"]
    
    try:
        analysis_object_id = validate_object_id(analysis_id, "Analysis")
        analysis = analyses_collection.find_one({
            "_id": analysis_object_id,
            "user_id": user_id
        })
        
        if not analysis:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Analysis not found or access denied"
            )
        
        return analysis
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error retrieving analysis: {str(e)}"
        )


def get_user_analysis_history(user_id: str, limit: int = 20) -> List[Dict]:
    """
    Get analysis history for a user.
    
    Args:
        user_id: User ID
        limit: Maximum number of results
        
    Returns:
        list: List of analysis summaries
    """
    db = get_database()
    analyses_collection = db["analyses"]
    
    analyses = list(analyses_collection.find({
        "user_id": user_id
    }).sort("created_at", -1).limit(limit))
    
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


# ============================================================================
# RESPONSE FORMATTING FUNCTIONS
# ============================================================================

def format_upload_response(resume_id: str, filename: str, text_length: int) -> Dict:
    """
    Format resume upload response.
    
    Args:
        resume_id: Created resume ID
        filename: Original filename
        text_length: Length of extracted text
        
    Returns:
        dict: Formatted response
    """
    return {
        "resume_id": resume_id,
        "file_name": filename,
        "extracted_text_length": text_length,
        "message": "Resume uploaded successfully"
    }


def format_analysis_response(
    analysis_id: str,
    resume_id: str,
    job_description_id: Optional[str],
    analysis_result: Dict
) -> Dict:
    """
    Format analysis response.
    
    Args:
        analysis_id: Created analysis ID
        resume_id: Resume ID
        job_description_id: Job description ID
        analysis_result: AI analysis results
        
    Returns:
        dict: Formatted response
    """
    return {
        "analysis_id": analysis_id,
        "resume_id": resume_id,
        "job_description_id": job_description_id,
        **analysis_result
    }


def format_analysis_result_response(analysis: Dict) -> Dict:
    """
    Format analysis result for GET request.
    
    Args:
        analysis: Analysis document from database
        
    Returns:
        dict: Formatted response
    """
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


# ============================================================================
# API ENDPOINTS - REQUEST HANDLERS
# ============================================================================

@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def handle_upload_resume(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    """
    Handle resume file upload request.
    
    Request Flow:
    1. Validate file type
    2. Validate file size
    3. Read file content
    4. Parse resume text (calls parse_resume from services)
    5. Validate extracted text
    6. Save to database
    7. Return formatted response
    
    Args:
        file: Uploaded resume file
        current_user: Authenticated user (from dependency)
        
    Returns:
        dict: Resume ID and upload info
        
    Raises:
        HTTPException: For validation errors or processing failures
    """
    try:
        # Validate file type
        file_ext = validate_file_type(file.filename)
        
        # Read file content
        file_content = await file.read()
        
        # Validate file size
        validate_file_size(file_content)
        
        # Parse resume text (would import from services)
        # from app.services.resume_parser import parse_resume
        # resume_text = parse_resume(file_content, file_ext)
        # For this file, showing the structure:
        resume_text = ""  # Would be actual parsed text
        
        # Validate extracted text
        validate_resume_text(resume_text)
        
        # Save to database
        resume_id = save_resume_to_db(
            current_user["id"],
            file.filename,
            file_ext,
            resume_text
        )
        
        # Return formatted response
        return format_upload_response(
            resume_id,
            file.filename,
            len(resume_text)
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing resume upload: {str(e)}"
        )


@router.post("/job-description", status_code=status.HTTP_201_CREATED)
async def handle_create_job_description(
    job_description: JobDescription,
    current_user: dict = Depends(get_current_user)
):
    """
    Handle job description creation request.
    
    Request Flow:
    1. Validate job description data (Pydantic model)
    2. Save to database
    3. Return job description ID
    
    Args:
        job_description: Job description data
        current_user: Authenticated user
        
    Returns:
        dict: Job description ID
    """
    try:
        job_id = save_job_description_to_db(
            current_user["id"],
            job_description
        )
        
        return {
            "job_description_id": job_id,
            "message": "Job description saved successfully"
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error saving job description: {str(e)}"
        )


@router.post("/analyze")
async def handle_analyze_resume(
    resume_id: str = Form(...),
    job_description_id: Optional[str] = Form(None),
    job_description_text: Optional[str] = Form(None),
    job_title: Optional[str] = Form(None),
    company: Optional[str] = Form(None),
    current_user: dict = Depends(get_current_user)
):
    """
    Handle resume analysis request.
    
    Request Flow:
    1. Validate resume_id format
    2. Get resume from database (with user validation)
    3. Get job description (from ID or text)
    4. Combine job description parts (title, company, text)
    5. Validate job description exists
    6. Call AI analysis service
    7. Save analysis to database
    8. Return formatted analysis results
    
    Args:
        resume_id: Resume ID to analyze
        job_description_id: Optional saved job description ID
        job_description_text: Optional job description text
        job_title: Optional job title
        company: Optional company name
        current_user: Authenticated user
        
    Returns:
        dict: Analysis results
    """
    try:
        # Get and validate resume
        resume = get_resume_from_db(resume_id, current_user["id"])
        
        # Build job description text
        job_description_text_final = ""
        job_description_id_final = job_description_id
        
        # Try to get from saved job description
        if job_description_id:
            job_desc = get_job_description_from_db(
                job_description_id,
                current_user["id"]
            )
            if job_desc:
                job_description_text_final = job_desc["description"]
                if job_desc.get("requirements"):
                    job_description_text_final += "\n\nRequirements:\n" + "\n".join(
                        job_desc["requirements"]
                    )
        
        # Use provided text if no saved description
        if not job_description_text_final and job_description_text:
            job_description_text_final = job_description_text
        
        # Add title and company if provided
        if job_title:
            job_description_text_final = f"Job Title: {job_title}\n\n{job_description_text_final}"
        if company:
            job_description_text_final = f"{job_description_text_final}\n\nCompany: {company}"
        
        # Validate job description exists
        validate_job_description(job_description_id, job_description_text_final)
        
        # Perform AI analysis (would import from services)
        # from app.services.ai_service import analyze_resume_job_fit
        # analysis_result = analyze_resume_job_fit(
        #     resume["resume_text"],
        #     job_description_text_final
        # )
        # For this file, showing the structure:
        analysis_result = {}  # Would be actual AI analysis result
        
        # Save analysis to database
        analysis_id = save_analysis_to_db(
            current_user["id"],
            resume_id,
            job_description_id_final,
            job_description_text_final,
            analysis_result
        )
        
        # Return formatted response
        return format_analysis_response(
            analysis_id,
            resume_id,
            job_description_id_final,
            analysis_result
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error during analysis: {str(e)}"
        )


@router.get("/results/{analysis_id}")
async def handle_get_analysis_result(
    analysis_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Handle get analysis result request.
    
    Request Flow:
    1. Validate analysis_id format
    2. Get analysis from database (with user validation)
    3. Format and return analysis data
    
    Args:
        analysis_id: Analysis ID
        current_user: Authenticated user
        
    Returns:
        dict: Analysis results
    """
    try:
        analysis = get_analysis_from_db(analysis_id, current_user["id"])
        return format_analysis_result_response(analysis)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error retrieving analysis: {str(e)}"
        )


@router.get("/history")
async def handle_get_analysis_history(
    current_user: dict = Depends(get_current_user)
):
    """
    Handle get analysis history request.
    
    Request Flow:
    1. Get user's analysis history from database
    2. Format and return list of analyses
    
    Args:
        current_user: Authenticated user
        
    Returns:
        list: List of analysis summaries
    """
    try:
        return get_user_analysis_history(current_user["id"])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error retrieving analysis history: {str(e)}"
        )


# ============================================================================
# ERROR HANDLING
# ============================================================================

@router.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    """Custom HTTP exception handler"""
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": exc.detail,
            "status_code": exc.status_code
        }
    )


# ============================================================================
# USAGE EXAMPLE
# ============================================================================

"""
HOW TO USE THIS REQUEST HANDLER:

1. UPLOAD RESUME:
   POST /api/analysis/upload
   Headers: {
     "Authorization": "Bearer <token>"
   }
   Body: FormData {
     "file": <PDF or DOCX file>
   }
   Response: {
     "resume_id": "...",
     "file_name": "...",
     "extracted_text_length": 1234,
     "message": "Resume uploaded successfully"
   }

2. CREATE JOB DESCRIPTION:
   POST /api/analysis/job-description
   Headers: {
     "Authorization": "Bearer <token>",
     "Content-Type": "application/json"
   }
   Body: {
     "title": "Software Engineer",
     "description": "Job description...",
     "requirements": ["Python", "FastAPI"],
     "company": "Tech Corp"
   }
   Response: {
     "job_description_id": "...",
     "message": "Job description saved successfully"
   }

3. ANALYZE RESUME:
   POST /api/analysis/analyze
   Headers: {
     "Authorization": "Bearer <token>"
   }
   Body: FormData {
     "resume_id": "...",
     "job_description_text": "Job description...",
     "job_title": "Software Engineer",
     "company": "Tech Corp"
   }
   Response: {
     "analysis_id": "...",
     "resume_id": "...",
     "fit_score": 85.0,
     "strengths": [...],
     "weaknesses": [...],
     ...
   }

4. GET ANALYSIS RESULT:
   GET /api/analysis/results/{analysis_id}
   Headers: {
     "Authorization": "Bearer <token>"
   }
   Response: {
     "analysis_id": "...",
     "fit_score": 85.0,
     "strengths": [...],
     ...
   }

5. GET ANALYSIS HISTORY:
   GET /api/analysis/history
   Headers: {
     "Authorization": "Bearer <token>"
   }
   Response: [
     {
       "analysis_id": "...",
       "resume_id": "...",
       "fit_score": 85.0,
       "status": "completed",
       "created_at": "..."
     },
     ...
   ]
"""

