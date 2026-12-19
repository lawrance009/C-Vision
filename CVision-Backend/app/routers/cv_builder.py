"""
CV Builder Routes
Handles CV creation, saving, and PDF generation
"""

from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.responses import Response
from typing import List, Optional
from app.models import CVData
from app.database import get_database
from app.routers.auth import get_current_user
from app.services.pdf_generator import generate_cv_pdf
from bson import ObjectId
from datetime import datetime
from pydantic import BaseModel

router = APIRouter()


class CVSaveRequest(BaseModel):
    """Request model for saving CV"""
    template_id: str
    cv_data: CVData
    cv_name: Optional[str] = "My CV"


class CVResponse(BaseModel):
    """Response model for CV"""
    cv_id: str
    user_id: str
    template_id: str
    cv_name: str
    cv_data: CVData
    created_at: datetime
    updated_at: datetime


@router.post("/", response_model=CVResponse, status_code=status.HTTP_201_CREATED)
async def create_cv(
    cv_request: CVSaveRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Create and save a new CV
    
    Args:
        cv_request: CV data and template ID
        current_user: Current authenticated user
        
    Returns:
        CVResponse: Created CV
    """
    db = get_database()
    cvs_collection = db["cvs"]
    templates_collection = db["cv_templates"]
    
    # Verify template exists
    try:
        template = templates_collection.find_one({"_id": ObjectId(cv_request.template_id)})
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
    
    # Create CV document
    cv_doc = {
        "user_id": current_user["id"],
        "template_id": cv_request.template_id,
        "cv_name": cv_request.cv_name,
        "cv_data": cv_request.cv_data.dict(),
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    result = cvs_collection.insert_one(cv_doc)
    cv_id = str(result.inserted_id)
    
    return CVResponse(
        cv_id=cv_id,
        **cv_doc
    )


@router.get("/", response_model=List[CVResponse])
async def get_user_cvs(current_user: dict = Depends(get_current_user)):
    """
    Get all CVs for the current user
    
    Args:
        current_user: Current authenticated user
        
    Returns:
        List[CVResponse]: List of user's CVs
    """
    db = get_database()
    cvs_collection = db["cvs"]
    
    cvs = list(cvs_collection.find({"user_id": current_user["id"]}).sort("updated_at", -1))
    
    result = []
    for cv in cvs:
        result.append(CVResponse(
            cv_id=str(cv["_id"]),
            user_id=cv["user_id"],
            template_id=cv["template_id"],
            cv_name=cv["cv_name"],
            cv_data=CVData(**cv["cv_data"]),
            created_at=cv["created_at"],
            updated_at=cv["updated_at"]
        ))
    
    return result


@router.get("/{cv_id}", response_model=CVResponse)
async def get_cv(
    cv_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Get a specific CV by ID
    
    Args:
        cv_id: CV ID
        current_user: Current authenticated user
        
    Returns:
        CVResponse: CV details
    """
    db = get_database()
    cvs_collection = db["cvs"]
    
    try:
        cv = cvs_collection.find_one({"_id": ObjectId(cv_id), "user_id": current_user["id"]})
        if not cv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="CV not found"
            )
        
        return CVResponse(
            cv_id=str(cv["_id"]),
            user_id=cv["user_id"],
            template_id=cv["template_id"],
            cv_name=cv["cv_name"],
            cv_data=CVData(**cv["cv_data"]),
            created_at=cv["created_at"],
            updated_at=cv["updated_at"]
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid CV ID: {str(e)}"
        )


@router.put("/{cv_id}", response_model=CVResponse)
async def update_cv(
    cv_id: str,
    cv_request: CVSaveRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Update an existing CV
    
    Args:
        cv_id: CV ID
        cv_request: Updated CV data
        current_user: Current authenticated user
        
    Returns:
        CVResponse: Updated CV
    """
    db = get_database()
    cvs_collection = db["cvs"]
    
    try:
        cv = cvs_collection.find_one({"_id": ObjectId(cv_id), "user_id": current_user["id"]})
        if not cv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="CV not found"
            )
        
        # Update CV
        update_data = {
            "template_id": cv_request.template_id,
            "cv_name": cv_request.cv_name,
            "cv_data": cv_request.cv_data.dict(),
            "updated_at": datetime.utcnow()
        }
        
        cvs_collection.update_one(
            {"_id": ObjectId(cv_id)},
            {"$set": update_data}
        )
        
        # Get updated CV
        updated_cv = cvs_collection.find_one({"_id": ObjectId(cv_id)})
        
        return CVResponse(
            cv_id=str(updated_cv["_id"]),
            user_id=updated_cv["user_id"],
            template_id=updated_cv["template_id"],
            cv_name=updated_cv["cv_name"],
            cv_data=CVData(**updated_cv["cv_data"]),
            created_at=updated_cv["created_at"],
            updated_at=updated_cv["updated_at"]
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error updating CV: {str(e)}"
        )


@router.get("/{cv_id}/pdf")
async def download_cv_pdf(
    cv_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Generate and download CV as PDF
    
    Args:
        cv_id: CV ID
        current_user: Current authenticated user
        
    Returns:
        PDF file
    """
    db = get_database()
    cvs_collection = db["cvs"]
    templates_collection = db["cv_templates"]
    
    try:
        cv = cvs_collection.find_one({"_id": ObjectId(cv_id), "user_id": current_user["id"]})
        if not cv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="CV not found"
            )
        
        template = templates_collection.find_one({"_id": ObjectId(cv["template_id"])})
        if not template:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found"
            )
        
        # Generate PDF
        pdf_bytes = generate_cv_pdf(CVData(**cv["cv_data"]), template)
        
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="{cv["cv_name"]}.pdf"'
            }
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error generating PDF: {str(e)}"
        )


@router.delete("/{cv_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_cv(
    cv_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Delete a CV
    
    Args:
        cv_id: CV ID
        current_user: Current authenticated user
    """
    db = get_database()
    cvs_collection = db["cvs"]
    
    try:
        result = cvs_collection.delete_one({
            "_id": ObjectId(cv_id),
            "user_id": current_user["id"]
        })
        
        if result.deleted_count == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="CV not found"
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error deleting CV: {str(e)}"
        )

