"""
Data Models for CVision
Defines the structure of data stored in MongoDB.
"""

from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Dict
from datetime import datetime
from enum import Enum


class AnalysisStatus(str, Enum):
    """Status of resume analysis"""
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


# ===== AUTHENTICATION MODELS =====

class UserSignup(BaseModel):
    """Model for user signup request"""
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=100)


class UserLogin(BaseModel):
    """Model for user login request"""
    email: EmailStr
    password: str = Field(max_length=128)


class GoogleAuthRequest(BaseModel):
    """Google OAuth access token from the browser"""
    access_token: str = Field(min_length=1, max_length=4096)


class UserResponse(BaseModel):
    """Model for user response (without password)"""
    id: str
    email: str
    full_name: str
    created_at: datetime


class TokenResponse(BaseModel):
    """Model for JWT token response"""
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ===== RESUME MODELS =====

class ResumeUpload(BaseModel):
    """Model for resume upload request"""
    file_name: str
    file_type: str  # "pdf" or "docx"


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


class OptimizedResume(BaseModel):
    """Model for optimized resume"""
    resume_id: str
    original_resume_id: str
    content: str  # The optimized resume text
    improvements_made: List[str]
    created_at: datetime


# ===== CV TEMPLATE MODELS =====

class CVTemplate(BaseModel):
    """Model for CV template"""
    template_id: str
    name: str
    description: str
    preview_image: Optional[str] = None
    category: str  # "modern", "classic", "creative", etc.
    is_premium: bool = False


class CVData(BaseModel):
    """Model for CV data structure"""
    personal_info: Dict
    summary: Optional[str] = None
    experience: List[Dict]
    education: List[Dict]
    skills: List[str]
    certifications: Optional[List[Dict]] = None
    projects: Optional[List[Dict]] = None
    languages: Optional[List[Dict]] = None
