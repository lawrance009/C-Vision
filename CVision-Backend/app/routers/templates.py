"""
CV Template Routes
Handles CV template operations (list, get, create templates)
"""

from fastapi import APIRouter, HTTPException, Depends, status
from typing import List
from app.models import CVTemplate
from app.database import get_database
from app.routers.auth import get_current_user
from bson import ObjectId
from datetime import datetime

router = APIRouter()


@router.get("/", response_model=List[CVTemplate])
async def get_templates():
    """
    Get all available CV templates
    
    Returns:
        List[CVTemplate]: List of all CV templates
    """
    db = get_database()
    templates_collection = db["cv_templates"]
    
    templates = list(templates_collection.find({}))
    
    # Convert ObjectId to string
    for template in templates:
        template["template_id"] = str(template["_id"])
        del template["_id"]
    
    return templates


@router.get("/{template_id}", response_model=CVTemplate)
async def get_template(template_id: str):
    """
    Get a specific CV template by ID
    
    Args:
        template_id: Template ID
        
    Returns:
        CVTemplate: Template details
    """
    db = get_database()
    templates_collection = db["cv_templates"]
    
    try:
        template = templates_collection.find_one({"_id": ObjectId(template_id)})
        if not template:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found"
            )
        
        template["template_id"] = str(template["_id"])
        del template["_id"]
        
        return template
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid template ID: {str(e)}"
        )


@router.post("/", response_model=CVTemplate, status_code=status.HTTP_201_CREATED)
async def create_template(
    template: CVTemplate,
    current_user: dict = Depends(get_current_user)
):
    """
    Create a new CV template (Admin only - for now, any authenticated user)
    
    Args:
        template: Template data
        current_user: Current authenticated user
        
    Returns:
        CVTemplate: Created template
    """
    db = get_database()
    templates_collection = db["cv_templates"]
    
    template_doc = {
        "name": template.name,
        "description": template.description,
        "preview_image": template.preview_image,
        "category": template.category,
        "is_premium": template.is_premium,
        "created_at": datetime.utcnow(),
        "created_by": current_user["id"]
    }
    
    result = templates_collection.insert_one(template_doc)
    template_id = str(result.inserted_id)
    
    return CVTemplate(
        template_id=template_id,
        **template_doc
    )

