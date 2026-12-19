"""
PDF Generator Service
Generates professional PDF resumes from CV data
"""

from reportlab.lib.pagesizes import letter, A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
from io import BytesIO
from app.models import CVData


def generate_cv_pdf(cv_data: CVData, template: dict) -> bytes:
    """
    Generate a professional PDF resume from CV data with proper formatting and alignment
    
    Args:
        cv_data: CV data structure
        template: Template information
        
    Returns:
        bytes: PDF file as bytes
    """
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer, 
        pagesize=letter, 
        topMargin=0.75*inch, 
        bottomMargin=0.75*inch,
        leftMargin=0.75*inch,
        rightMargin=0.75*inch
    )
    
    # Container for the 'Flowable' objects
    elements = []
    
    # Define styles
    styles = getSampleStyleSheet()
    
    # Custom styles with better formatting
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=26,
        textColor=colors.HexColor('#144ee3'),
        spaceAfter=8,
        spaceBefore=0,
        alignment=TA_CENTER,
        fontName='Helvetica-Bold',
        leading=30
    )
    
    heading_style = ParagraphStyle(
        'CustomHeading',
        parent=styles['Heading2'],
        fontSize=14,
        textColor=colors.HexColor('#144ee3'),
        spaceAfter=10,
        spaceBefore=16,
        fontName='Helvetica-Bold',
        leading=18,
        borderWidth=0,
        borderPadding=0
    )
    
    normal_style = ParagraphStyle(
        'CustomNormal',
        parent=styles['Normal'],
        fontSize=10.5,
        leading=14,
        spaceAfter=6,
        alignment=TA_LEFT,
        fontName='Helvetica'
    )
    
    bold_style = ParagraphStyle(
        'BoldStyle',
        parent=normal_style,
        fontName='Helvetica-Bold',
        fontSize=10.5
    )
    
    # Personal Information Section
    personal_info = cv_data.personal_info
    name = personal_info.get('full_name', '')
    email = personal_info.get('email', '')
    phone = personal_info.get('phone', '')
    address = personal_info.get('address', '')
    linkedin = personal_info.get('linkedin', '')
    website = personal_info.get('website', '')
    
    # Header with name
    elements.append(Paragraph(name, title_style))
    elements.append(Spacer(1, 0.1*inch))
    
    # Contact information - better formatted
    contact_info = []
    if email:
        contact_info.append(email)
    if phone:
        contact_info.append(phone)
    if address:
        contact_info.append(address)
    if linkedin:
        # Clean LinkedIn URL
        linkedin_clean = linkedin.replace("https://", "").replace("http://", "").replace("www.", "")
        contact_info.append(f"LinkedIn: {linkedin_clean}")
    if website:
        website_clean = website.replace("https://", "").replace("http://", "").replace("www.", "")
        contact_info.append(f"Website: {website_clean}")
    
    if contact_info:
        contact_text = " • ".join(contact_info)
        contact_style = ParagraphStyle(
            'ContactStyle',
            parent=normal_style,
            fontSize=10,
            alignment=TA_CENTER,
            spaceAfter=16
        )
        elements.append(Paragraph(contact_text, contact_style))
        elements.append(Spacer(1, 0.15*inch))
    
    # Professional Summary
    if cv_data.summary:
        elements.append(Paragraph("PROFESSIONAL SUMMARY", heading_style))
        summary_style = ParagraphStyle(
            'SummaryStyle',
            parent=normal_style,
            fontSize=10.5,
            leading=15,
            spaceAfter=12
        )
        elements.append(Paragraph(cv_data.summary, summary_style))
        elements.append(Spacer(1, 0.15*inch))
    
    # Experience Section
    if cv_data.experience:
        elements.append(Paragraph("PROFESSIONAL EXPERIENCE", heading_style))
        for exp in cv_data.experience:
            # Job title and company - better formatted
            job_title = exp.get('job_title', '')
            company = exp.get('company', '')
            location = exp.get('location', '')
            start_date = exp.get('start_date', '')
            end_date = exp.get('end_date', 'Present')
            
            # Create a table for better alignment
            job_header_data = []
            job_title_text = f"<b>{job_title}</b>"
            if company:
                job_title_text += f" | {company}"
            
            date_text = ""
            if start_date:
                date_text = f"{start_date} - {end_date}"
            
            # Use table for better alignment
            job_table_data = [
                [Paragraph(job_title_text, bold_style), Paragraph(date_text, normal_style)]
            ]
            job_table = Table(job_table_data, colWidths=[4*inch, 2.5*inch])
            job_table.setStyle(TableStyle([
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('ALIGN', (0, 0), (0, -1), 'LEFT'),
                ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
            ]))
            elements.append(job_table)
            
            if location:
                location_style = ParagraphStyle(
                    'LocationStyle',
                    parent=normal_style,
                    fontSize=9.5,
                    textColor=colors.HexColor('#666666'),
                    spaceAfter=6
                )
                elements.append(Paragraph(location, location_style))
            
            # Job description
            description = exp.get('description', '')
            if description:
                desc_style = ParagraphStyle(
                    'DescStyle',
                    parent=normal_style,
                    fontSize=10,
                    leading=13,
                    leftIndent=0,
                    spaceAfter=8
                )
                elements.append(Paragraph(description, desc_style))
            
            # Achievements
            achievements = exp.get('achievements', [])
            if achievements:
                for achievement in achievements:
                    achievement_style = ParagraphStyle(
                        'AchievementStyle',
                        parent=normal_style,
                        fontSize=10,
                        leading=13,
                        leftIndent=12,
                        spaceAfter=4,
                        bulletIndent=12
                    )
                    elements.append(Paragraph(f"• {achievement}", achievement_style))
            
            elements.append(Spacer(1, 0.2*inch))
    
    # Education Section
    if cv_data.education:
        elements.append(Paragraph("EDUCATION", heading_style))
        for edu in cv_data.education:
            degree = edu.get('degree', '')
            institution = edu.get('institution', '')
            location = edu.get('location', '')
            graduation_date = edu.get('graduation_date', '')
            gpa = edu.get('gpa', '')
            
            # Better formatted education entry
            edu_table_data = []
            degree_text = f"<b>{degree}</b>"
            if institution:
                degree_text += f" | {institution}"
            
            date_gpa_text = ""
            if graduation_date:
                date_gpa_text = graduation_date
            if gpa:
                if date_gpa_text:
                    date_gpa_text += f" | GPA: {gpa}"
                else:
                    date_gpa_text = f"GPA: {gpa}"
            
            edu_table_data.append([
                Paragraph(degree_text, bold_style), 
                Paragraph(date_gpa_text, normal_style)
            ])
            
            edu_table = Table(edu_table_data, colWidths=[4*inch, 2.5*inch])
            edu_table.setStyle(TableStyle([
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('ALIGN', (0, 0), (0, -1), 'LEFT'),
                ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
            ]))
            elements.append(edu_table)
            
            if location:
                location_style = ParagraphStyle(
                    'EduLocationStyle',
                    parent=normal_style,
                    fontSize=9.5,
                    textColor=colors.HexColor('#666666'),
                    spaceAfter=8
                )
                elements.append(Paragraph(location, location_style))
            
            elements.append(Spacer(1, 0.12*inch))
    
    # Skills Section
    if cv_data.skills:
        elements.append(Paragraph("SKILLS", heading_style))
        # Format skills in a more readable way
        skills_list = [skill.strip() for skill in cv_data.skills if skill.strip()]
        if skills_list:
            # Create bullet points or comma-separated based on length
            if len(skills_list) <= 10:
                skills_text = " • ".join(skills_list)
            else:
                # Split into two columns for many skills
                mid = len(skills_list) // 2
                skills_text = " • ".join(skills_list[:mid]) + "<br/>" + " • ".join(skills_list[mid:])
            
            skills_style = ParagraphStyle(
                'SkillsStyle',
                parent=normal_style,
                fontSize=10,
                leading=14,
                spaceAfter=12
            )
            elements.append(Paragraph(skills_text, skills_style))
        elements.append(Spacer(1, 0.15*inch))
    
    # Certifications
    if cv_data.certifications:
        elements.append(Paragraph("Certifications", heading_style))
        for cert in cv_data.certifications:
            cert_name = cert.get('name', '')
            issuer = cert.get('issuer', '')
            date = cert.get('date', '')
            
            cert_text = f"<b>{cert_name}</b>"
            if issuer:
                cert_text += f" - {issuer}"
            if date:
                cert_text += f" | {date}"
            
            elements.append(Paragraph(cert_text, normal_style))
            elements.append(Spacer(1, 0.1*inch))
    
    # Projects
    if cv_data.projects:
        elements.append(Paragraph("PROJECTS", heading_style))
        for project in cv_data.projects:
            project_name = project.get('name', '')
            description = project.get('description', '')
            technologies = project.get('technologies', [])
            link = project.get('link', '')
            
            project_text = f"<b>{project_name}</b>"
            if link:
                link_clean = link.replace("https://", "").replace("http://", "").replace("www.", "")
                project_text += f" | {link_clean}"
            
            project_title_style = ParagraphStyle(
                'ProjectTitleStyle',
                parent=bold_style,
                fontSize=10.5,
                spaceAfter=4
            )
            elements.append(Paragraph(project_text, project_title_style))
            
            if description:
                project_desc_style = ParagraphStyle(
                    'ProjectDescStyle',
                    parent=normal_style,
                    fontSize=10,
                    leading=13,
                    spaceAfter=4
                )
                elements.append(Paragraph(description, project_desc_style))
            
            if technologies:
                tech_text = "<i>Technologies:</i> " + ", ".join(technologies)
                tech_style = ParagraphStyle(
                    'TechStyle',
                    parent=normal_style,
                    fontSize=9.5,
                    textColor=colors.HexColor('#666666'),
                    spaceAfter=8
                )
                elements.append(Paragraph(tech_text, tech_style))
            
            elements.append(Spacer(1, 0.12*inch))
    
    # Languages
    if cv_data.languages:
        elements.append(Paragraph("LANGUAGES", heading_style))
        lang_list = []
        for lang in cv_data.languages:
            language = lang.get('language', '')
            proficiency = lang.get('proficiency', '')
            
            if language:
                lang_text = f"<b>{language}</b>"
                if proficiency:
                    lang_text += f" ({proficiency})"
                lang_list.append(lang_text)
        
        if lang_list:
            lang_text = " • ".join(lang_list)
            lang_style = ParagraphStyle(
                'LangStyle',
                parent=normal_style,
                fontSize=10,
                leading=13,
                spaceAfter=8
            )
            elements.append(Paragraph(lang_text, lang_style))
    
    # Build PDF
    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()

