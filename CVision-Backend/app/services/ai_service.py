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
from openai import APIConnectionError, APIStatusError, APITimeoutError, BadRequestError, OpenAI

from app.services import ai_budget

load_dotenv()
log = logging.getLogger("cvision.ai")

# Initialize OpenAI client
# No automatic retries: each one can be billed, and the budget reserves the cost of one call.
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY") or "missing", max_retries=0)


class AIServiceError(Exception):
    """The AI step failed. The message is safe to show to users."""

    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


NOT_CONFIGURED = "AI analysis isn't configured on this server (missing OPENAI_API_KEY)."


BUDGET_REACHED = (
    "CVision has reached its AI limit for this month, so new checks are paused until next month. "
    "Everything you've saved still works."
)


# gpt-4o-mini, used before, is switched off by OpenAI on 14 January 2027.
MODEL = os.getenv("OPENAI_MODEL", "").strip() or "gpt-6-luna"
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


def _configured() -> bool:
    return os.getenv("OPENAI_API_KEY", "").strip() not in ("", "your_key_here")


def _complete(kind: str, system: str, prompt: str, temperature: float, max_tokens: int, timeout: int) -> Dict:
    """One JSON answer from the AI, paid for out of the monthly budget."""
    if not _configured():
        raise AIServiceError(NOT_CONFIGURED, status=503)
    try:
        reservation = ai_budget.reserve(len(system) + len(prompt), max_tokens)
    except ai_budget.BudgetReached as e:
        raise AIServiceError(BUDGET_REACHED, status=503) from e

    started = time.perf_counter()
    # With reasoning off the model accepts a temperature, and 0 keeps repeat answers as close as it can.
    tuning = {"temperature": temperature, "seed": 7, "extra_body": {"reasoning_effort": "none"}}
    try:
        while True:
            try:
                response = client.chat.completions.create(
                    model=MODEL,
                    messages=[{"role": "system", "content": system}, {"role": "user", "content": prompt}],
                    response_format={"type": "json_object"},
                    max_completion_tokens=max_tokens,
                    timeout=timeout,
                    **tuning,
                )
                break
            except BadRequestError as e:
                # Models differ in which of these they accept. Drop the refused one and ask again.
                refused = {"reasoning_effort": "extra_body"}.get(e.param, e.param)
                if refused not in tuning:
                    raise
                log.warning("ai.setting_refused", extra={"ctx": {"model": MODEL, "setting": e.param}})
                del tuning[refused]
    except Exception as e:
        # A refused or never-delivered request is free. After a timeout the answer may still have
        # been written and billed, so the reserved cost stays counted.
        refused = isinstance(e, APIStatusError)
        undelivered = isinstance(e, APIConnectionError) and not isinstance(e, APITimeoutError)
        if refused or undelivered:
            ai_budget.settle(reservation, 0)
        # An error, not a warning: a bad key or an empty OpenAI account needs someone to act.
        log.error(f"ai.{kind}.failed", extra={"ctx": {"error": type(e).__name__, "ms": _ms(started)}})
        raise AIServiceError("The AI step failed. Try again in a moment.") from e

    usage = response.usage
    if usage:
        ai_budget.settle(reservation, ai_budget.cost_micro(usage.prompt_tokens, usage.completion_tokens))
    log.info(f"ai.{kind}.ok", extra={"ctx": {
        "model": MODEL, "ms": _ms(started),
        "prompt_tokens": getattr(usage, "prompt_tokens", None),
        "completion_tokens": getattr(usage, "completion_tokens", None),
    }})
    try:
        data = json.loads(response.choices[0].message.content or "")
    except (ValueError, IndexError):
        data = None
    if not isinstance(data, dict):
        log.warning(f"ai.{kind}.not_json")
        raise AIServiceError("The AI returned something we couldn't use. Try again.")
    return data


def match_cv_to_job(resume_text: str, job_description: str) -> Dict:
    """
    One structured AI call: the job's requirements, each with a status and a
    verbatim quote from the CV. The caller validates it (matching.AIMatch),
    checks the quotes and decides the verdict in code.
    """
    prompt = MATCH_PROMPT.format(job=job_description, cv=resume_text[:MAX_CV_CHARS])
    return _complete("match", MATCH_SYSTEM, prompt, temperature=0, max_tokens=2500, timeout=60)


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


def create_optimized_cv_data(resume_text: str, job_description: str, requirements: List[Dict] = ()) -> Dict:
    """Tailored CV data plus "changes". The caller runs honesty.guard_cv on it."""
    def names(status):
        return ", ".join(r["skill"] for r in requirements if r.get("status") == status) or "none"

    prompt = OPTIMIZE_PROMPT.format(
        met=names("met"), partial=names("partial"), missing=names("missing"),
        job=job_description, cv=resume_text[:MAX_CV_CHARS],
    )
    return _complete("optimize", OPTIMIZE_SYSTEM, prompt, temperature=0.2, max_tokens=4000, timeout=90)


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
    return _complete("learn", LEARN_SYSTEM, prompt, temperature=0.3, max_tokens=2500, timeout=90)
