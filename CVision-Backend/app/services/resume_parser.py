"""
Resume Parser Service
Extracts text from PDF and DOCX resume files.
"""

from pypdf import PdfReader
from docx import Document
from io import BytesIO
from typing import Union


def extract_text_from_pdf(file_content: bytes) -> str:
    """
    Extract text from a PDF file.
    
    Args:
        file_content: PDF file as bytes
        
    Returns:
        str: Extracted text from PDF
    """
    try:
        pdf_file = BytesIO(file_content)
        pdf_reader = PdfReader(pdf_file)
        
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text() + "\n"
        
        return text.strip()
    except Exception as e:
        raise Exception(f"Error extracting text from PDF: {str(e)}")


def extract_text_from_docx(file_content: bytes) -> str:
    """
    Extract text from a DOCX file.
    
    Args:
        file_content: DOCX file as bytes
        
    Returns:
        str: Extracted text from DOCX
    """
    try:
        docx_file = BytesIO(file_content)
        doc = Document(docx_file)
        
        text = ""
        for paragraph in doc.paragraphs:
            text += paragraph.text + "\n"
        
        return text.strip()
    except Exception as e:
        raise Exception(f"Error extracting text from DOCX: {str(e)}")


def parse_resume(file_content: bytes, file_type: str) -> str:
    """
    Parse resume file and extract text.
    
    Args:
        file_content: File content as bytes
        file_type: File type ("pdf" or "docx")
        
    Returns:
        str: Extracted text from resume
    """
    if file_type.lower() == "pdf":
        return extract_text_from_pdf(file_content)
    elif file_type.lower() in ["docx", "doc"]:
        return extract_text_from_docx(file_content)
    else:
        raise ValueError(f"Unsupported file type: {file_type}")

