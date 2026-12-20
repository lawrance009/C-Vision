"""
CV Builder Routes: saved CVs and PDF printing.

Saving uses optimistic concurrency (docs/decisions/0010-autosave-with-versions.md):
every CV has a `version` number. A save says which version it was based on, and the update
only matches if that is still the current version. If another tab or device saved in between,
nothing is overwritten: the answer is 409 Conflict and the person chooses what to keep.

Endpoints are plain `def` so blocking work (pymongo, Chromium) runs in FastAPI's thread pool
instead of freezing the server.
"""

import logging
import re
from datetime import datetime
from typing import List, Optional

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field
from pymongo import ReturnDocument

from app.database import get_database
from app.models import CVData
from app.routers.auth import get_current_user
from app.services import rate_limit
from app.services.layouts import DEFAULT_LAYOUT, LayoutKey, layout_of
from app.services.pdf_render import PdfBusy, PdfRenderError, html_to_pdf
from app.services.rate_limit import Limit, RateLimited

router = APIRouter()
log = logging.getLogger("cvision.cv")

PDF_PER_USER = Limit("pdf-user", hits=20, seconds=10 * 60)
NOT_FOUND = "That CV could not be found."


class CVCreate(BaseModel):
    layout: LayoutKey = DEFAULT_LAYOUT
    cv_name: str = Field(default="My CV", max_length=120)
    cv_data: CVData


class CVUpdate(CVCreate):
    version: int = Field(ge=0, description="The version this edit started from")
    force: bool = Field(default=False, description="Overwrite even if someone saved since")


class CVRename(BaseModel):
    cv_name: str = Field(min_length=1, max_length=120)


class PdfRequest(BaseModel):
    html: str = Field(min_length=1)
    file_name: str = Field(default="CV", max_length=120)


class CVResponse(BaseModel):
    cv_id: str
    layout: str
    cv_name: str
    cv_data: CVData
    version: int
    created_at: datetime
    updated_at: datetime


def _cvs():
    return get_database()["cvs"]


def _oid(cv_id: str) -> ObjectId:
    try:
        return ObjectId(cv_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=404, detail=NOT_FOUND)


def _own(cv_id: str, user_id: str) -> dict:
    doc = _cvs().find_one({"_id": _oid(cv_id), "user_id": user_id})
    if doc is None:
        raise HTTPException(status_code=404, detail=NOT_FOUND)
    return doc


def _out(doc: dict) -> CVResponse:
    return CVResponse(
        cv_id=str(doc["_id"]),
        layout=layout_of(doc),
        cv_name=doc.get("cv_name") or "My CV",
        cv_data=CVData(**doc["cv_data"]),
        version=doc.get("version", 0),
        created_at=doc["created_at"],
        updated_at=doc["updated_at"],
    )


def _version_filter(version: int) -> dict:
    # CVs saved before versions existed have no `version` field; treat that as version 0.
    if version == 0:
        return {"$or": [{"version": 0}, {"version": {"$exists": False}}]}
    return {"version": version}


@router.post("/", response_model=CVResponse, status_code=status.HTTP_201_CREATED)
def create_cv(body: CVCreate, current_user: dict = Depends(get_current_user)):
    now = datetime.utcnow()
    doc = {
        "user_id": current_user["id"],
        "layout": body.layout,
        "cv_name": body.cv_name.strip() or "My CV",
        "cv_data": body.cv_data.model_dump(),
        "version": 1,
        "created_at": now,
        "updated_at": now,
    }
    doc["_id"] = _cvs().insert_one(doc).inserted_id
    return _out(doc)


@router.get("/", response_model=List[CVResponse])
def list_cvs(current_user: dict = Depends(get_current_user)):
    docs = _cvs().find({"user_id": current_user["id"]}).sort("updated_at", -1)
    return [_out(d) for d in docs]


@router.get("/{cv_id}", response_model=CVResponse)
def get_cv(cv_id: str, current_user: dict = Depends(get_current_user)):
    return _out(_own(cv_id, current_user["id"]))


@router.put("/{cv_id}", response_model=CVResponse)
def update_cv(cv_id: str, body: CVUpdate, current_user: dict = Depends(get_current_user)):
    """
    Save an edit. The filter includes the version the edit started from, so the update is a
    compare-and-set in one atomic operation: it matches only if nobody saved in between.
    """
    oid = _oid(cv_id)
    owner = {"_id": oid, "user_id": current_user["id"]}
    match = owner if body.force else {**owner, **_version_filter(body.version)}
    changes = {
        "layout": body.layout,
        "cv_name": body.cv_name.strip() or "My CV",
        "cv_data": body.cv_data.model_dump(),
        "updated_at": datetime.utcnow(),
    }

    doc = _cvs().find_one_and_update(match, {"$set": changes, "$inc": {"version": 1}}, return_document=ReturnDocument.AFTER)
    if doc is not None:
        return _out(doc)

    current = _cvs().find_one(owner, {"version": 1, "updated_at": 1})
    if current is None:
        raise HTTPException(status_code=404, detail=NOT_FOUND)
    log.info("cv.save_conflict")
    return JSONResponse(
        status_code=409,
        content={
            "detail": "This CV was changed somewhere else (another tab or device) after you opened it.",
            "reason": "conflict",
            "current_version": current.get("version", 0),
            "updated_at": current["updated_at"].isoformat() + "Z",
        },
    )


@router.patch("/{cv_id}", response_model=CVResponse)
def rename_cv(cv_id: str, body: CVRename, current_user: dict = Depends(get_current_user)):
    doc = _cvs().find_one_and_update(
        {"_id": _oid(cv_id), "user_id": current_user["id"]},
        {"$set": {"cv_name": body.cv_name.strip(), "updated_at": datetime.utcnow()}, "$inc": {"version": 1}},
        return_document=ReturnDocument.AFTER,
    )
    if doc is None:
        raise HTTPException(status_code=404, detail=NOT_FOUND)
    return _out(doc)


@router.post("/{cv_id}/duplicate", response_model=CVResponse, status_code=status.HTTP_201_CREATED)
def duplicate_cv(cv_id: str, current_user: dict = Depends(get_current_user)):
    src = _own(cv_id, current_user["id"])
    now = datetime.utcnow()
    name = f"Copy of {src.get('cv_name') or 'My CV'}"[:120]
    doc = {
        "user_id": current_user["id"],
        "layout": layout_of(src),
        "cv_name": name,
        "cv_data": src["cv_data"],
        "version": 1,
        "created_at": now,
        "updated_at": now,
    }
    doc["_id"] = _cvs().insert_one(doc).inserted_id
    return _out(doc)


@router.delete("/{cv_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cv(cv_id: str, current_user: dict = Depends(get_current_user)):
    result = _cvs().delete_one({"_id": _oid(cv_id), "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail=NOT_FOUND)


# ===== PDF =====

def _safe_file_name(name: str) -> str:
    cleaned = re.sub(r"[^\w\- ]+", "", name).strip().replace(" ", "_")
    return (cleaned or "CV")[:80] + ".pdf"


@router.post("/pdf")
def render_pdf(body: PdfRequest, current_user: dict = Depends(get_current_user)):
    """
    Print the CV the browser drew (static HTML from the same component as the preview).
    Rate limited per user: each render starts a Chromium, the most expensive thing we do.
    """
    try:
        rate_limit.hit(PDF_PER_USER, current_user["id"])
    except RateLimited as e:
        raise HTTPException(
            status_code=429,
            detail=f"You've made a lot of PDFs in a short time. Try again in {max(1, round(e.retry_after / 60))} minutes.",
            headers={"Retry-After": str(e.retry_after)},
        )
    try:
        pdf = html_to_pdf(body.html)
    except PdfBusy as e:
        raise HTTPException(status_code=503, detail=str(e), headers={"Retry-After": "30"})
    except PdfRenderError as e:
        raise HTTPException(status_code=502, detail=str(e))
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{_safe_file_name(body.file_name)}"'},
    )
