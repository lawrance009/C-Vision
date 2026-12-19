import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import "./CVBuilder.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function CVBuilder() {
  const { templateId } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();
  
  const [template, setTemplate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [cvId, setCvId] = useState(null);
  const [cvData, setCvData] = useState({
    personal_info: {
      full_name: "",
      email: "",
      phone: "",
      address: "",
      linkedin: "",
      website: ""
    },
    summary: "",
    experience: [],
    education: [],
    skills: [],
    certifications: [],
    projects: [],
    languages: []
  });

  useEffect(() => {
    // Check for cvId in URL params
    const urlParams = new URLSearchParams(window.location.search);
    const cvIdParam = urlParams.get("cvId");
    
    if (templateId) {
      fetchTemplate();
    }
    
    if (cvIdParam) {
      setCvId(cvIdParam);
      fetchCV(cvIdParam);
    }
  }, [templateId]);

  const fetchTemplate = async () => {
    try {
      const response = await fetch(`${API_URL}/api/templates/${templateId}`);
      if (!response.ok) throw new Error("Template not found");
      const data = await response.json();
      setTemplate(data);
    } catch (err) {
      console.error("Error fetching template:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCV = async (id) => {
    try {
      const response = await fetch(`${API_URL}/api/cv/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) throw new Error("CV not found");
      const data = await response.json();
      
      // Set CV data
      if (data.cv_data) {
        setCvData(data.cv_data);
      }
      
      // Update template if different
      if (data.template_id && data.template_id !== templateId) {
        const templateResponse = await fetch(`${API_URL}/api/templates/${data.template_id}`);
        if (templateResponse.ok) {
          const templateData = await templateResponse.json();
          setTemplate(templateData);
        }
      }
    } catch (err) {
      console.error("Error fetching CV:", err);
    }
  };

  const updatePersonalInfo = (field, value) => {
    setCvData(prev => ({
      ...prev,
      personal_info: { ...prev.personal_info, [field]: value }
    }));
  };

  const addExperience = () => {
    setCvData(prev => ({
      ...prev,
      experience: [...prev.experience, {
        job_title: "",
        company: "",
        location: "",
        start_date: "",
        end_date: "",
        description: "",
        achievements: []
      }]
    }));
  };

  const updateExperience = (index, field, value) => {
    setCvData(prev => ({
      ...prev,
      experience: prev.experience.map((exp, i) => 
        i === index ? { ...exp, [field]: value } : exp
      )
    }));
  };

  const addEducation = () => {
    setCvData(prev => ({
      ...prev,
      education: [...prev.education, {
        degree: "",
        institution: "",
        location: "",
        graduation_date: "",
        gpa: ""
      }]
    }));
  };

  const updateEducation = (index, field, value) => {
    setCvData(prev => ({
      ...prev,
      education: prev.education.map((edu, i) => 
        i === index ? { ...edu, [field]: value } : edu
      )
    }));
  };

  const addSkill = () => {
    setCvData(prev => ({
      ...prev,
      skills: [...prev.skills, ""]
    }));
  };

  const updateSkill = (index, value) => {
    setCvData(prev => ({
      ...prev,
      skills: prev.skills.map((skill, i) => i === index ? value : skill)
    }));
  };

  const handleSave = async () => {
    if (!token) {
      alert("Please login to save your CV");
      return;
    }

    setSaving(true);
    try {
      const url = cvId ? `${API_URL}/api/cv/${cvId}` : `${API_URL}/api/cv/`;
      const method = cvId ? "PUT" : "POST";
      
      const response = await fetch(url, {
        method: method,
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          template_id: templateId,
          cv_data: cvData,
          cv_name: cvData.personal_info.full_name || "My CV"
        })
      });

      if (!response.ok) throw new Error("Failed to save CV");
      
      const savedCv = await response.json();
      if (!cvId) {
        setCvId(savedCv.cv_id);
        // Update URL to include cvId
        navigate(`/build/${templateId}?cvId=${savedCv.cv_id}`, { replace: true });
      }
      alert("CV saved successfully!");
      console.log("Saved CV:", savedCv);
    } catch (err) {
      alert("Error saving CV: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async () => {
    if (!token) {
      alert("Please login to download your CV");
      return;
    }

    if (!cvData.personal_info.full_name) {
      alert("Please fill in at least your full name before downloading");
      return;
    }

    setDownloading(true);
    try {
      let downloadCvId = cvId;
      
      // First save the CV if it hasn't been saved yet
      if (!downloadCvId) {
        const saveResponse = await fetch(`${API_URL}/api/cv/`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
            template_id: templateId,
            cv_data: cvData,
            cv_name: cvData.personal_info.full_name || "My CV"
          })
        });

        if (!saveResponse.ok) throw new Error("Failed to save CV before download");
        
        const savedCv = await saveResponse.json();
        downloadCvId = savedCv.cv_id;
        setCvId(downloadCvId);
      }

      // Now download the PDF
      const response = await fetch(`${API_URL}/api/cv/${downloadCvId}/pdf`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Failed to generate PDF");
      }

      // Get the PDF blob
      const blob = await response.blob();
      
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const fileName = `${cvData.personal_info.full_name.replace(/\s+/g, "_") || "My_CV"}.pdf`;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
    } catch (err) {
      alert("Error downloading CV: " + err.message);
      console.error("Download error:", err);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return <div className="cv-builder-page"><div className="loading">Loading...</div></div>;
  }

  return (
    <div className="cv-builder-page">
      <div className="cv-builder-container">
        <div className="cv-builder-header">
          <h1>Build Your CV - {template?.name}</h1>
          <div className="cv-builder-actions">
            <button className="btn-secondary" onClick={() => navigate("/templates")}>
              Change Template
            </button>
            <button className="btn-secondary" onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save CV"}
            </button>
            <button className="btn-primary" onClick={handleDownload} disabled={downloading || !cvData.personal_info.full_name}>
              {downloading ? "Downloading..." : "📥 Download PDF"}
            </button>
          </div>
        </div>

        <div className="cv-builder-content">
          {/* Personal Information */}
          <section className="cv-section">
            <h2>Personal Information</h2>
            <div className="form-grid">
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  value={cvData.personal_info.full_name}
                  onChange={(e) => updatePersonalInfo("full_name", e.target.value)}
                  placeholder="John Doe"
                />
              </div>
              <div className="form-group">
                <label>Email *</label>
                <input
                  type="email"
                  value={cvData.personal_info.email}
                  onChange={(e) => updatePersonalInfo("email", e.target.value)}
                  placeholder="john@example.com"
                />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input
                  type="tel"
                  value={cvData.personal_info.phone}
                  onChange={(e) => updatePersonalInfo("phone", e.target.value)}
                  placeholder="+1 234 567 8900"
                />
              </div>
              <div className="form-group">
                <label>Address</label>
                <input
                  type="text"
                  value={cvData.personal_info.address}
                  onChange={(e) => updatePersonalInfo("address", e.target.value)}
                  placeholder="City, Country"
                />
              </div>
              <div className="form-group">
                <label>LinkedIn</label>
                <input
                  type="url"
                  value={cvData.personal_info.linkedin}
                  onChange={(e) => updatePersonalInfo("linkedin", e.target.value)}
                  placeholder="linkedin.com/in/johndoe"
                />
              </div>
              <div className="form-group">
                <label>Website</label>
                <input
                  type="url"
                  value={cvData.personal_info.website}
                  onChange={(e) => updatePersonalInfo("website", e.target.value)}
                  placeholder="johndoe.com"
                />
              </div>
            </div>
          </section>

          {/* Professional Summary */}
          <section className="cv-section">
            <h2>Professional Summary</h2>
            <textarea
              value={cvData.summary}
              onChange={(e) => setCvData(prev => ({ ...prev, summary: e.target.value }))}
              placeholder="Write a brief summary of your professional background..."
              rows={4}
            />
          </section>

          {/* Experience */}
          <section className="cv-section">
            <div className="section-header">
              <h2>Experience</h2>
              <button className="btn-add" onClick={addExperience}>+ Add Experience</button>
            </div>
            {cvData.experience.map((exp, index) => (
              <div key={index} className="experience-item">
                <div className="form-grid">
                  <div className="form-group">
                    <label>Job Title *</label>
                    <input
                      type="text"
                      value={exp.job_title}
                      onChange={(e) => updateExperience(index, "job_title", e.target.value)}
                      placeholder="Software Engineer"
                    />
                  </div>
                  <div className="form-group">
                    <label>Company *</label>
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) => updateExperience(index, "company", e.target.value)}
                      placeholder="Tech Company Inc."
                    />
                  </div>
                  <div className="form-group">
                    <label>Location</label>
                    <input
                      type="text"
                      value={exp.location}
                      onChange={(e) => updateExperience(index, "location", e.target.value)}
                      placeholder="New York, NY"
                    />
                  </div>
                  <div className="form-group">
                    <label>Start Date</label>
                    <input
                      type="text"
                      value={exp.start_date}
                      onChange={(e) => updateExperience(index, "start_date", e.target.value)}
                      placeholder="Jan 2020"
                    />
                  </div>
                  <div className="form-group">
                    <label>End Date</label>
                    <input
                      type="text"
                      value={exp.end_date}
                      onChange={(e) => updateExperience(index, "end_date", e.target.value)}
                      placeholder="Present"
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea
                    value={exp.description}
                    onChange={(e) => updateExperience(index, "description", e.target.value)}
                    placeholder="Describe your responsibilities and achievements..."
                    rows={3}
                  />
                </div>
              </div>
            ))}
          </section>

          {/* Education */}
          <section className="cv-section">
            <div className="section-header">
              <h2>Education</h2>
              <button className="btn-add" onClick={addEducation}>+ Add Education</button>
            </div>
            {cvData.education.map((edu, index) => (
              <div key={index} className="education-item">
                <div className="form-grid">
                  <div className="form-group">
                    <label>Degree *</label>
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) => updateEducation(index, "degree", e.target.value)}
                      placeholder="Bachelor of Science"
                    />
                  </div>
                  <div className="form-group">
                    <label>Institution *</label>
                    <input
                      type="text"
                      value={edu.institution}
                      onChange={(e) => updateEducation(index, "institution", e.target.value)}
                      placeholder="University Name"
                    />
                  </div>
                  <div className="form-group">
                    <label>Location</label>
                    <input
                      type="text"
                      value={edu.location}
                      onChange={(e) => updateEducation(index, "location", e.target.value)}
                      placeholder="City, Country"
                    />
                  </div>
                  <div className="form-group">
                    <label>Graduation Date</label>
                    <input
                      type="text"
                      value={edu.graduation_date}
                      onChange={(e) => updateEducation(index, "graduation_date", e.target.value)}
                      placeholder="May 2020"
                    />
                  </div>
                  <div className="form-group">
                    <label>GPA</label>
                    <input
                      type="text"
                      value={edu.gpa}
                      onChange={(e) => updateEducation(index, "gpa", e.target.value)}
                      placeholder="3.8/4.0"
                    />
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* Skills */}
          <section className="cv-section">
            <div className="section-header">
              <h2>Skills</h2>
              <button className="btn-add" onClick={addSkill}>+ Add Skill</button>
            </div>
            <div className="skills-list">
              {cvData.skills.map((skill, index) => (
                <div key={index} className="skill-item">
                  <input
                    type="text"
                    value={skill}
                    onChange={(e) => updateSkill(index, e.target.value)}
                    placeholder="e.g., Python, JavaScript"
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

