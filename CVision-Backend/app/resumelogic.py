"""
================================================================================
COMPLETE RESUME UPLOAD & PROCESSING LOGIC - ALL IN ONE FILE
================================================================================
This file contains all resume upload, parsing, and AI analysis logic.
It consolidates:
- File upload handling (PDF/DOCX)
- Text extraction from resumes
- AI-powered resume analysis
- Job description matching
- Optimized CV creation

File Location: CVision-Backend/app/resumelogic.py
================================================================================
"""

# ============================================================================
# IMPORTS
# ============================================================================

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, status, Form
from fastapi.responses import JSONResponse
from typing import Optional, Dict, List
from datetime import datetime
from bson import ObjectId
from openai import OpenAI
from dotenv import load_dotenv
import PyPDF2
from docx import Document
from io import BytesIO
import os
import json
import re

load_dotenv()

# ============================================================================
# CONFIGURATION
# ============================================================================

# OpenAI Configuration
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY else None

# File Upload Directory
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# FastAPI Router
router = APIRouter()

# ============================================================================
# DATABASE HELPER (Simplified for this file)
# ============================================================================

def get_database():
    """
    Get MongoDB database connection.
    Note: In production, this would use the database.py module.
    """
    from pymongo import MongoClient
    from dotenv import load_dotenv
    import os
    
    load_dotenv()
    MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    DATABASE_NAME = os.getenv("DATABASE_NAME", "cvision_db")
    
    client = MongoClient(MONGODB_URI)
    return client[DATABASE_NAME]


# ============================================================================
# RESUME PARSING - TEXT EXTRACTION
# ============================================================================

def extract_text_from_pdf(file_content: bytes) -> str:
    """
    Extract text from a PDF file.
    
    Args:
        file_content: PDF file as bytes
        
    Returns:
        str: Extracted text from PDF
        
    Raises:
        Exception: If PDF extraction fails
    """
    try:
        pdf_file = BytesIO(file_content)
        pdf_reader = PyPDF2.PdfReader(pdf_file)
        
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text() + "\n"
        
        return text.strip()
    except Exception as e:
        raise Exception(f"Error extracting text from PDF: {str(e)}")


def extract_text_from_docx(file_content: bytes) -> str:
    """
    Extract text from a DOCX file.
    
    Args:
        file_content: DOCX file as bytes
        
    Returns:
        str: Extracted text from DOCX
        
    Raises:
        Exception: If DOCX extraction fails
    """
    try:
        docx_file = BytesIO(file_content)
        doc = Document(docx_file)
        
        text = ""
        for paragraph in doc.paragraphs:
            text += paragraph.text + "\n"
        
        return text.strip()
    except Exception as e:
        raise Exception(f"Error extracting text from DOCX: {str(e)}")


def parse_resume(file_content: bytes, file_type: str) -> str:
    """
    Parse resume file and extract text based on file type.
    
    Args:
        file_content: File content as bytes
        file_type: File type ("pdf", "docx", or "doc")
        
    Returns:
        str: Extracted text from resume
        
    Raises:
        ValueError: If file type is unsupported
    """
    if file_type.lower() == "pdf":
        return extract_text_from_pdf(file_content)
    elif file_type.lower() in ["docx", "doc"]:
        return extract_text_from_docx(file_content)
    else:
        raise ValueError(f"Unsupported file type: {file_type}")


# ============================================================================
# AI ANALYSIS - RESUME JOB MATCHING
# ============================================================================

def analyze_resume_job_fit(resume_text: str, job_description: str) -> Dict:
    """
    Analyze how well a resume matches a job description using AI.
    
    Flow:
    1. Send resume and job description to OpenAI
    2. Get detailed analysis with fit score, strengths, weaknesses
    3. Return structured analysis results
    
    Args:
        resume_text: Extracted text from resume
        job_description: Job description text
        
    Returns:
        dict: Analysis results with:
            - fit_score (0-100)
            - strengths (list)
            - weaknesses (list)
            - missing_keywords (list)
            - recommendations (list)
            - detailed_analysis (dict)
            - semantic_analysis (dict)
    """
    
    # Return mock data if OpenAI key is not set
    if not OPENAI_API_KEY:
        return {
            "fit_score": 75.0,
            "strengths": [
                "Strong technical background",
                "Relevant work experience",
                "Good educational qualifications"
            ],
            "weaknesses": [
                "Missing some key skills mentioned in job description",
                "Could highlight achievements more prominently"
            ],
            "missing_keywords": ["Python", "Machine Learning", "API Development"],
            "recommendations": [
                "Add more specific technical skills",
                "Quantify your achievements with metrics",
                "Tailor your summary to match job requirements"
            ],
            "semantic_analysis": {
                "skill_match": 0.7,
                "experience_match": 0.8,
                "education_match": 0.9
            }
        }
    
    try:
        # Create comprehensive prompt for detailed analysis
        prompt = f"""You are an expert resume analyzer and career advisor. Provide a VERY EXPLICIT and DETAILED analysis of how well this resume matches the job description.

RESUME:
{resume_text}

JOB DESCRIPTION:
{job_description}

Provide an extremely detailed and explicit analysis in the following JSON format:
{{
    "fit_score": <number between 0-100>,
    "strengths": [<list of 5-8 specific strengths with examples from the resume>],
    "weaknesses": [<list of 5-8 specific weaknesses with explanations of what's missing>],
    "missing_keywords": [<list of important keywords from job description not found in resume>],
    "recommendations": [<list of 5-8 detailed, actionable recommendations with specific examples>],
    "detailed_analysis": {{
        "summary": "<2-3 sentences summarizing the overall match>",
        "skill_analysis": "<explicit analysis of skill match with specific examples>",
        "experience_analysis": "<explicit analysis of experience relevance with specific examples>",
        "education_analysis": "<explicit analysis of education match>",
        "keyword_coverage": "<explicit analysis of keyword coverage>",
        "improvement_areas": "<explicit list of areas that need improvement>"
    }},
    "semantic_analysis": {{
        "skill_match": <number between 0-1>,
        "experience_match": <number between 0-1>,
        "education_match": <number between 0-1>
    }}
}}

IMPORTANT: Be extremely explicit, specific, and detailed. Include concrete examples from both the resume and job description. Explain WHY each strength/weakness matters for this specific job."""

        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {
                    "role": "system",
                    "content": "You are an expert career advisor and resume analyst. Provide extremely detailed, explicit, and actionable feedback with specific examples. Be thorough and comprehensive in your analysis."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.7,
            max_tokens=2500
        )
        
        # Parse the response
        analysis_text = response.choices[0].message.content
        
        # Extract JSON from response
        json_match = re.search(r'\{.*\}', analysis_text, re.DOTALL)
        if json_match:
            analysis_data = json.loads(json_match.group())
            return analysis_data
        else:
            raise ValueError("Could not parse AI response as JSON")
        
    except Exception as e:
        print(f"Error in AI analysis: {str(e)}")
        # Return fallback analysis
        return {
            "fit_score": 70.0,
            "strengths": [
                "Resume structure is clear",
                "Contains relevant experience"
            ],
            "weaknesses": [
                "Could better match job requirements",
                "Some skills may need highlighting"
            ],
            "missing_keywords": [],
            "recommendations": [
                "Review job description carefully",
                "Tailor resume to match requirements",
                "Highlight relevant achievements"
            ],
            "semantic_analysis": {
                "skill_match": 0.65,
                "experience_match": 0.70,
                "education_match": 0.75
            },
            "error": str(e)
        }


# ============================================================================
# AI OPTIMIZATION - CREATE OPTIMIZED CV DATA
# ============================================================================

def create_optimized_cv_data(resume_text: str, job_description: str) -> Dict:
    """
    Extract CV data from resume text and create an optimized CV structure
    tailored for the specific job description.
    
    Flow:
    1. Parse resume text to extract all information
    2. Optimize content for job description
    3. Return structured CV data
    
    Args:
        resume_text: Extracted text from the original resume
        job_description: Job description to optimize for
        
    Returns:
        dict: Structured CV data with:
            - personal_info (name, email, phone, etc.)
            - summary (optimized professional summary)
            - experience (list of work experiences)
            - education (list of education entries)
            - skills (list of skills)
            - certifications, projects, languages
    """
    
    # Return mock data if OpenAI key is not set
    if not OPENAI_API_KEY:
        return {
            "personal_info": {
                "full_name": "Extracted from resume",
                "email": "",
                "phone": "",
                "address": "",
                "linkedin": "",
                "website": ""
            },
            "summary": "Professional summary optimized for this position",
            "experience": [],
            "education": [],
            "skills": [],
            "certifications": [],
            "projects": [],
            "languages": []
        }
    
    try:
        prompt = f"""You are an expert CV/resume parser and builder. Your task is to VERY CAREFULLY read and extract EVERY piece of information from the resume text below, then create a structured CV optimized for the job description.

ORIGINAL RESUME TEXT (READ THIS VERY CAREFULLY):
{resume_text}

JOB DESCRIPTION TO OPTIMIZE FOR:
{job_description}

CRITICAL INSTRUCTIONS:
1. READ THE RESUME TEXT LINE BY LINE - extract EVERY detail including:
   - Full name (look at the top/header of resume)
   - Email address (look for @ symbol)
   - Phone number (look for digits, +, -, parentheses)
   - Physical address (look for street, city, state, country)
   - LinkedIn profile (look for linkedin.com or LinkedIn)
   - Personal website/portfolio (look for http, https, www)
   - ALL work experiences with dates, companies, locations, job titles
   - ALL education entries with degrees, institutions, dates, GPAs
   - ALL skills mentioned anywhere in the resume
   - ALL certifications with names, issuers, dates
   - ALL projects with names, descriptions, technologies
   - ALL languages with proficiency levels
   - Professional summary/objective if present

2. EXTRACT EVERYTHING - Do not skip any information. If you see it in the resume, include it.

3. OPTIMIZE for the job:
   - Rewrite the professional summary to highlight qualifications matching the job
   - Emphasize experiences and achievements relevant to the job requirements
   - Prioritize skills that match the job description
   - Use keywords from the job description naturally
   - Quantify achievements where possible (numbers, percentages, metrics)

4. MAINTAIN ACCURACY - All extracted information must be truthful and accurate to the original resume.

Return ONLY valid JSON in this exact format (no markdown, no code blocks, just pure JSON):
{{
    "personal_info": {{
        "full_name": "<extract exact full name from resume>",
        "email": "<extract email address if present, else empty string>",
        "phone": "<extract phone number if present, else empty string>",
        "address": "<extract full address if present, else empty string>",
        "linkedin": "<extract LinkedIn URL if present, else empty string>",
        "website": "<extract website URL if present, else empty string>"
    }},
    "summary": "<create 2-3 sentence professional summary optimized for this job, highlighting most relevant qualifications>",
    "experience": [
        {{
            "job_title": "<exact job title from resume>",
            "company": "<exact company name from resume>",
            "location": "<location if mentioned, else empty string>",
            "start_date": "<exact start date from resume>",
            "end_date": "<exact end date or 'Present' if current>",
            "description": "<rewrite job description emphasizing achievements and responsibilities relevant to the job. Include metrics and action verbs. Make it impactful but truthful>"
        }}
    ],
    "education": [
        {{
            "degree": "<exact degree name from resume>",
            "institution": "<exact institution name from resume>",
            "location": "<location if mentioned, else empty string>",
            "graduation_date": "<exact graduation date from resume>",
            "gpa": "<GPA if mentioned, else empty string>"
        }}
    ],
    "skills": ["<list ALL skills found in resume, prioritizing job-relevant ones first>"],
    "certifications": [
        {{
            "name": "<exact certification name>",
            "issuer": "<issuing organization>",
            "date": "<date if present, else empty string>"
        }}
    ],
    "projects": [
        {{
            "name": "<project name>",
            "description": "<project description emphasizing job relevance>",
            "technologies": ["<technologies used>"]
        }}
    ],
    "languages": [
        {{
            "language": "<language name>",
            "proficiency": "<proficiency level if mentioned>"
        }}
    ]
}}

Remember: Extract EVERYTHING. Be thorough. Don't miss any details."""

        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {
                    "role": "system",
                    "content": "You are an expert CV/resume parser. Your job is to extract EVERY piece of information from resumes with extreme accuracy. Read carefully, extract thoroughly, and maintain complete accuracy. You MUST return ONLY valid JSON format, no markdown code blocks, no explanations, just pure JSON."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.3,
            max_tokens=4000
        )
        
        # Parse the response
        analysis_text = response.choices[0].message.content
        
        # Try to parse as JSON directly
        try:
            cv_data = json.loads(analysis_text)
            return cv_data
        except json.JSONDecodeError:
            # Fallback: try to extract JSON from markdown or text
            json_match = re.search(r'\{.*\}', analysis_text, re.DOTALL)
            if json_match:
                cv_data = json.loads(json_match.group())
                return cv_data
            else:
                raise ValueError("Could not parse AI response as JSON")
        
    except Exception as e:
        print(f"Error creating optimized CV data: {str(e)}")
        # Return fallback structure
        return {
            "personal_info": {
                "full_name": "",
                "email": "",
                "phone": "",
                "address": "",
                "linkedin": "",
                "website": ""
            },
            "summary": "",
            "experience": [],
            "education": [],
            "skills": [],
            "certifications": [],
            "projects": [],
            "languages": [],
            "error": str(e)
        }


# ============================================================================
# API ENDPOINTS - RESUME UPLOAD
# ============================================================================

# Note: get_current_user dependency would be imported from auth.py
# For this consolidated file, we'll show the structure

@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),
    current_user: dict = Depends(None)  # Would use get_current_user from auth
):
    """
    Upload a resume file (PDF or DOCX) and extract text.
    
    Flow:
    1. Validate file type (PDF or DOCX)
    2. Read file content
    3. Parse and extract text
    4. Save to database
    5. Return resume ID
    
    Args:
        file: Resume file (PDF or DOCX)
        current_user: Current authenticated user
        
    Returns:
        dict: Resume ID and extracted text info
        
    Raises:
        HTTPException: If file type invalid or extraction fails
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


# ============================================================================
# API ENDPOINTS - RESUME ANALYSIS
# ============================================================================

@router.post("/analyze")
async def analyze_resume(
    resume_id: str = Form(...),
    job_description_id: Optional[str] = Form(None),
    job_description_text: Optional[str] = Form(None),
    job_title: Optional[str] = Form(None),
    company: Optional[str] = Form(None),
    current_user: dict = Depends(None)  # Would use get_current_user from auth
):
    """
    Analyze resume against job description using AI.
    
    Flow:
    1. Get resume from database
    2. Get job description (from ID or text)
    3. Call AI analysis function
    4. Save analysis results to database
    5. Return analysis results
    
    Args:
        resume_id: Resume ID to analyze
        job_description_id: Optional job description ID
        job_description_text: Optional job description text
        job_title: Optional job title
        company: Optional company name
        current_user: Current authenticated user
        
    Returns:
        dict: Analysis results with fit score, strengths, weaknesses, etc.
    """
    db = get_database()
    resumes_collection = db["resumes"]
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
    job_description_text_final = job_description_text or ""
    
    if job_description_id:
        job_descriptions_collection = db["job_descriptions"]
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
    
    # Add title and company if provided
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
        "job_description_id": job_description_id,
        "job_description_text": job_description_text_final,
        "fit_score": float(analysis_result.get("fit_score", 0)),
        "strengths": analysis_result.get("strengths", []),
        "weaknesses": analysis_result.get("weaknesses", []),
        "missing_keywords": analysis_result.get("missing_keywords", []),
        "recommendations": analysis_result.get("recommendations", []),
        "detailed_analysis": analysis_result.get("detailed_analysis", {}),
        "semantic_analysis": analysis_result.get("semantic_analysis", {}),
        "status": "completed",
        "created_at": datetime.utcnow()
    }
    
    result = analyses_collection.insert_one(analysis_doc)
    analysis_id = str(result.inserted_id)
    
    return {
        "analysis_id": analysis_id,
        "resume_id": resume_id,
        "job_description_id": job_description_id,
        **analysis_result
    }


# ============================================================================
# API ENDPOINTS - CREATE OPTIMIZED CV
# ============================================================================

@router.post("/create-optimized-cv")
async def create_optimized_cv(
    analysis_id: str = Form(...),
    template_id: str = Form(...),
    current_user: dict = Depends(None)  # Would use get_current_user from auth
):
    """
    Create an optimized CV from analysis results.
    
    Flow:
    1. Get analysis from database
    2. Get original resume
    3. Get job description
    4. Call AI to create optimized CV data
    5. Save optimized CV to database
    6. Return CV data
    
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
    cvs_collection = db["cvs"]
    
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
    
    # Get job description
    job_description_text = analysis.get("job_description_text", "")
    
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


# ============================================================================
# USAGE EXAMPLE
# ============================================================================

"""
HOW TO USE THIS RESUME PROCESSING SYSTEM:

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

2. ANALYZE RESUME:
   POST /api/analysis/analyze
   Headers: {
     "Authorization": "Bearer <token>"
   }
   Body: FormData {
     "resume_id": "...",
     "job_description_text": "Job description here...",
     "job_title": "Software Engineer",
     "company": "Tech Corp"
   }
   Response: {
     "analysis_id": "...",
     "fit_score": 85.0,
     "strengths": [...],
     "weaknesses": [...],
     "recommendations": [...],
     ...
   }

3. CREATE OPTIMIZED CV:
   POST /api/analysis/create-optimized-cv
   Headers: {
     "Authorization": "Bearer <token>"
   }
   Body: FormData {
     "analysis_id": "...",
     "template_id": "..."
   }
   Response: {
     "cv_id": "...",
     "template_id": "...",
     "cv_data": {
       "personal_info": {...},
       "summary": "...",
       "experience": [...],
       ...
     }
   }
"""


