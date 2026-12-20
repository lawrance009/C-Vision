"""
CV layouts are code, not data (docs/decisions/0008-cv-templates-in-code.md).

The layouts themselves (markup and CSS) live in the frontend, in CVDocument.jsx and cv.css,
and the frontend's lib/templates.js holds their names and descriptions. The backend only
needs to know which keys are valid, so a saved CV can't point at a layout that doesn't exist.

Adding a layout: add its key here and in lib/templates.js, then draw it in CVDocument.
"""

from typing import Literal

LayoutKey = Literal["modern", "classic", "sidebar", "swiss"]
LAYOUT_KEYS: tuple[str, ...] = ("modern", "classic", "sidebar", "swiss")
DEFAULT_LAYOUT = "modern"


def layout_of(doc: dict) -> str:
    """The layout a saved CV uses. CVs from before layouts were keys fall back to the default."""
    key = doc.get("layout")
    return key if key in LAYOUT_KEYS else DEFAULT_LAYOUT
