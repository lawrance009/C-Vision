"""
Seed Initial CV Templates
Run this script to add default CV templates to the database
"""

from app.database import get_database
from datetime import datetime

def seed_templates():
    """Add default CV templates to database"""
    db = get_database()
    templates_collection = db["cv_templates"]
    
    # Check if templates already exist
    if templates_collection.count_documents({}) > 0:
        print("Templates  already exist. Skipping seed.")
        return
    
    templates = [
        {
            "name": "Modern Professional",
            "description": "Clean, modern design perfect for tech and creative industries. Features a sleek layout with emphasis on skills and experience.",
            "preview_image": None,
            "category": "modern",
            "is_premium": False,
            "created_at": datetime.utcnow()
        },
        {
            "name": "Classic Executive",
            "description": "Traditional, professional template ideal for corporate and executive positions. Emphasizes experience and achievements.",
            "preview_image": None,
            "category": "classic",
            "is_premium": False,
            "created_at": datetime.utcnow()
        },
        {
            "name": "Creative Portfolio",
            "description": "Eye-catching design for designers, artists, and creative professionals. Showcases projects and creative work.",
            "preview_image": None,
            "category": "creative",
            "is_premium": False,
            "created_at": datetime.utcnow()
        },
        {
            "name": "Minimalist",
            "description": "Simple, clean design that lets your content shine. Perfect for any industry where clarity is key.",
            "preview_image": None,
            "category": "minimalist",
            "is_premium": False,
            "created_at": datetime.utcnow()
        },
        {
            "name": "Tech Specialist",
            "description": "Designed for software engineers and tech professionals. Highlights technical skills and projects prominently.",
            "preview_image": None,
            "category": "tech",
            "is_premium": False,
            "created_at": datetime.utcnow()
        }
    ]
    
    result = templates_collection.insert_many(templates)
    print(f"[SUCCESS] Successfully seeded {len(result.inserted_ids)} templates!")
    print("\nTemplates added:")
    for template in templates:
        print(f"  - {template['name']} ({template['category']})")

if __name__ == "__main__":
    seed_templates()

