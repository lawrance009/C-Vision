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


OPTIMIZE_SYSTEM = (
    "You tailor CVs for a careers tool whose promise is honesty. You may reorder, reword and "
    "emphasise what the CV already shows. You never add a skill, tool, employer, date, number or "
    "achievement that is not in the original CV. You return only JSON."
)

OPTIMIZE_PROMPT = """Tailor this CV for the job below.

What the check found (use it):
- Proven in the CV (bring these forward, keep the evidence): {met}
- Only partly shown (make the existing evidence clearer, do not exaggerate): {partial}
- NOT in the CV (do not mention these anywhere): {missing}

Rules:
1. Copy names, employers, job titles, dates, schools, numbers and contact details exactly.
2. Rewrite the summary in 2-3 sentences around the proven requirements.
3. Reorder bullets so the most relevant come first; reword them with strong verbs, keeping every fact true.
4. "skills": only skills that appear in the original CV, most relevant first.
5. "changes": up to 10 notes on what you changed. "before" is the original wording copied word for word
   (empty if you only reordered), "after" is your wording, "reason" says which requirement it serves.

Return JSON with exactly these keys:
{{"personal_info": {{"full_name": "", "email": "", "phone": "", "address": "", "linkedin": "", "website": ""}},
 "summary": "",
 "experience": [{{"job_title": "", "company": "", "location": "", "start_date": "", "end_date": "", "description": "one bullet per line"}}],
 "education": [{{"degree": "", "institution": "", "location": "", "graduation_date": "", "gpa": ""}}],
 "skills": [],
 "certifications": [{{"name": "", "issuer": "", "date": ""}}],
 "projects": [{{"name": "", "description": "", "technologies": []}}],
 "languages": [{{"language": "", "proficiency": ""}}],
 "changes": [{{"section": "", "before": "", "after": "", "reason": ""}}]}}

JOB DESCRIPTION:
<<<
{job}
>>>

ORIGINAL CV:
<<<
{cv}
>>>"""


def _json_call(kind: str, system: str, prompt: str, temperature: float, max_tokens: int) -> Dict:
    if not os.getenv("OPENAI_API_KEY"):
        raise AIServiceError(NOT_CONFIGURED)
    started = time.perf_counter()
    try:
        response = client.chat.completions.create(
            model=MODEL,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            response_format={"type": "json_object"},
            temperature=temperature,
            seed=7,
            max_tokens=max_tokens,
            timeout=90,
        )
        data = json.loads(response.choices[0].message.content or "{}")
    except Exception as e:
        log.warning(f"ai.{kind}.failed", extra={"ctx": {"error": type(e).__name__, "ms": _ms(started)}})
        raise AIServiceError("The AI step failed. Try again in a moment.") from e
    usage = getattr(response, "usage", None)
    log.info(f"ai.{kind}.ok", extra={"ctx": {
        "model": MODEL, "ms": _ms(started),
        "prompt_tokens": getattr(usage, "prompt_tokens", None),
        "completion_tokens": getattr(usage, "completion_tokens", None),
    }})
    if not isinstance(data, dict):
        raise AIServiceError("The AI returned something we couldn't use. Try again.")
    return data


def create_optimized_cv_data(resume_text: str, job_description: str, requirements: List[Dict] = ()) -> Dict:
    """Tailored CV data plus "changes". The caller runs honesty.guard_cv on it."""
    def names(status):
        return ", ".join(r["skill"] for r in requirements if r.get("status") == status) or "none"

    prompt = OPTIMIZE_PROMPT.format(
        met=names("met"), partial=names("partial"), missing=names("missing"),
        job=job_description, cv=resume_text[:MAX_CV_CHARS],
    )
    return _json_call("optimize", OPTIMIZE_SYSTEM, prompt, temperature=0.2, max_tokens=4000)


LEARN_SYSTEM = (
    "You are a practical career coach. You explain skills plainly and suggest realistic ways to learn "
    "and prove them. You never invent links, course names or providers. You return only JSON."
)

LEARN_PROMPT = """The person is missing these must-haves for the job below: {gaps}

For each one, write:
- "skill": the skill, exactly as given
- "what": one sentence, plain English, what it is
- "why": one sentence on why THIS job needs it, based on the job description
- "steps": 2-4 concrete learning steps. Each has "type" (one of: docs, course, project, practice, certification)
  and "text" (what to do, without links or brand names of courses)
- "hours": a realistic total to reach a level worth putting on a CV, as a whole number
- "proof": one sentence on how to show it on a CV once done (e.g. a project bullet)

Return JSON: {{"plan": [{{"skill": "", "what": "", "why": "", "steps": [{{"type": "project", "text": ""}}], "hours": 20, "proof": ""}}]}}

JOB DESCRIPTION:
<<<
{job}
>>>"""


def create_learning_plan(job_description: str, gaps: List[str]) -> Dict:
    prompt = LEARN_PROMPT.format(gaps=", ".join(gaps), job=job_description[:15000])
    return _json_call("learn", LEARN_SYSTEM, prompt, temperature=0.3, max_tokens=2500)
