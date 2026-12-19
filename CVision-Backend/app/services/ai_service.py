"""
AI Service for Resume Analysis
Uses OpenAI API for semantic analysis and recommendations
"""

from openai import OpenAI
from dotenv import load_dotenv
import os
from typing import Dict, List

load_dotenv()

# Initialize OpenAI client
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))


def analyze_resume_job_fit(resume_text: str, job_description: str) -> Dict:
    """
    Analyze how well a resume matches a job description using AI
    
    Args:
        resume_text: Extracted text from resume
        job_description: Job description text
        
    Returns:
        dict: Analysis results with fit score, strengths, weaknesses, etc.
    """
    
    if not os.getenv("OPENAI_API_KEY"):
        # Return mock data if OpenAI key is not set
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
        # Create a comprehensive prompt for explicit and detailed analysis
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
            model="gpt-4o-mini",  # Using cost-effective model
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
        
        # Try to extract JSON from the response
        import json
        import re
        
        # Look for JSON in the response
        json_match = re.search(r'\{.*\}', analysis_text, re.DOTALL)
        if json_match:
            analysis_data = json.loads(json_match.group())
        else:
            # Fallback: parse manually or return structured response
            raise ValueError("Could not parse AI response as JSON")
        
        return analysis_data
        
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


def extract_keywords(text: str) -> List[str]:
    """
    Extract important keywords from text
    
    Args:
        text: Text to extract keywords from
        
    Returns:
        List of important keywords
    """
    # Simple keyword extraction (can be enhanced)
    import re
    
    # Common technical terms and skills
    common_skills = [
        "python", "javascript", "react", "node", "java", "sql", "mongodb",
        "aws", "docker", "kubernetes", "git", "agile", "scrum", "api",
        "machine learning", "ai", "data science", "frontend", "backend"
    ]
    
    text_lower = text.lower()
    found_keywords = []
    
    for skill in common_skills:
        if skill in text_lower:
            found_keywords.append(skill.title())
    
    return found_keywords[:10]  # Return top 10


def create_optimized_cv_data(resume_text: str, job_description: str) -> Dict:
    """
    Extract CV data from resume text and create an optimized CV structure
    tailored for the specific job description.
    
    Args:
        resume_text: Extracted text from the original resume
        job_description: Job description to optimize for
        
    Returns:
        dict: Structured CV data optimized for the job
    """
    
    if not os.getenv("OPENAI_API_KEY"):
        # Return mock structured data if OpenAI key is not set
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
            temperature=0.3,  # Lower temperature for more accurate extraction
            max_tokens=4000  # Increased for longer resumes
        )
        
        # Parse the response
        import json
        analysis_text = response.choices[0].message.content
        
        # Try to parse as JSON directly
        try:
            cv_data = json.loads(analysis_text)
            return cv_data
        except json.JSONDecodeError:
            # Fallback: try to extract JSON from markdown or text
            import re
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

