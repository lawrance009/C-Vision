"""
AI Service for Resume Analysis
Uses OpenAI API for semantic analysis and recommendations
"""

import json
import logging
import os
import time
from typing import Dict, List

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()
log = logging.getLogger("cvision.ai")

# Initialize OpenAI client
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY") or "missing")


class AIServiceError(Exception):
    """The AI step failed. The message is safe to show to users."""


NOT_CONFIGURED = "AI analysis isn't configured on this server (missing OPENAI_API_KEY)."


MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
MAX_CV_CHARS = 20000

MATCH_SYSTEM = (
    "You audit a CV against a job description for a careers tool whose promise is honesty. "
    "You never invent experience. You return only JSON."
)

MATCH_PROMPT = """Read the job description and the CV below.

1. List the job's requirements (at most 15). Merge duplicates. For each one:
   - "requirement": a short phrase in plain English, as the job states it
   - "skill": the core skill or credential in 1-4 words (e.g. "React", "RN license", "Team leadership")
   - "importance": "must" if the job says required, must, minimum, or lists it as a core duty; "nice" if preferred, bonus, plus, or nice to have
2. For each requirement, decide from the CV only:
   - "status": "met" (clearly shown), "partial" (related or weaker evidence, e.g. fewer years), or "missing"
   - "evidence": for met or partial, copy ONE sentence or phrase from the CV, word for word, that proves it. Do not paraphrase. Empty for missing.
   - "note": one short sentence explaining the decision (e.g. "3 years asked, about 2 shown").
3. "summary": two sentences on the overall fit, plain and direct.
4. "recommendations": up to 5 concrete next steps. Only suggest adding things to the CV if the CV suggests the person has done them; otherwise suggest learning.
5. "job_title" and "company" if the job description states them, else "".

Return JSON with exactly these keys:
{{"job_title": "", "company": "", "requirements": [{{"requirement": "", "skill": "", "importance": "must", "status": "met", "evidence": "", "note": ""}}], "summary": "", "recommendations": []}}

JOB DESCRIPTION:
<<<
{job}
>>>

CV:
<<<
{cv}
>>>"""


def match_cv_to_job(resume_text: str, job_description: str) -> Dict:
    """
    One structured AI call: the job's requirements, each with a status and a
    verbatim quote from the CV. The caller validates it (matching.AIMatch),
    checks the quotes and decides the verdict in code.
    """
    if not os.getenv("OPENAI_API_KEY"):
        raise AIServiceError(NOT_CONFIGURED)

    started = time.perf_counter()
    try:
        response = client.chat.completions.create(
            model=MODEL,
            messages=[
                {"role": "system", "content": MATCH_SYSTEM},
                {"role": "user", "content": MATCH_PROMPT.format(job=job_description, cv=resume_text[:MAX_CV_CHARS])},
            ],
            response_format={"type": "json_object"},
            temperature=0,
            seed=7,
            max_tokens=2500,
            timeout=60,
        )
        data = json.loads(response.choices[0].message.content or "{}")
    except Exception as e:
        log.warning("ai.match.failed", extra={"ctx": {"error": type(e).__name__, "ms": _ms(started)}})
        raise AIServiceError("The AI analysis failed. Try again in a moment.") from e

    usage = getattr(response, "usage", None)
    log.info(
        "ai.match.ok",
        extra={"ctx": {
            "model": MODEL,
            "ms": _ms(started),
            "prompt_tokens": getattr(usage, "prompt_tokens", None),
            "completion_tokens": getattr(usage, "completion_tokens", None),
        }},
    )
    return data


def _ms(started: float) -> int:
    return round((time.perf_counter() - started) * 1000)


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
        raise AIServiceError(NOT_CONFIGURED)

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
            model=MODEL,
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
        log.warning("ai.optimize.failed", extra={"ctx": {"error": type(e).__name__}})
        raise AIServiceError("Creating the optimized CV failed. Try again in a moment.") from e
