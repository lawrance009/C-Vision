import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import "./AnalyzeCV.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function AnalyzeCV() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: Upload, 2: Job Description, 3: Analyzing, 4: Results
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeId, setResumeId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [jobDescription, setJobDescription] = useState({
    title: "",
    description: "",
    company: "",
    requirements: ""
  });
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [error, setError] = useState("");

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const ext = file.name.split(".").pop().toLowerCase();
      if (!["pdf", "docx", "doc"].includes(ext)) {
        setError("Please upload a PDF or DOCX file");
        return;
      }
      setResumeFile(file);
      setError("");
    }
  };

  const handleUpload = async () => {
    if (!resumeFile) {
      setError("Please select a file");
      return;
    }

    setUploading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", resumeFile);

      const response = await fetch(`${API_URL}/api/analysis/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Upload failed");
      }

      const data = await response.json();
      setResumeId(data.resume_id);
      setStep(2);
    } catch (err) {
      setError(err.message || "Failed to upload resume");
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!jobDescription.description.trim()) {
      setError("Please enter a job description");
      return;
    }

    setAnalyzing(true);
    setError("");
    setStep(3);

    try {
      const formData = new FormData();
      formData.append("resume_id", resumeId);
      formData.append("job_description_text", jobDescription.description);

      if (jobDescription.title) {
        formData.append("job_title", jobDescription.title);
      }
      if (jobDescription.company) {
        formData.append("company", jobDescription.company);
      }

      const response = await fetch(`${API_URL}/api/analysis/analyze`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Analysis failed");
      }

      const data = await response.json();
      setAnalysisResult({ ...data, analysis_id: data.analysis_id });
      setStep(4);
    } catch (err) {
      setError(err.message || "Failed to analyze resume");
      setStep(2);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setResumeFile(null);
    setResumeId(null);
    setJobDescription({ title: "", description: "", company: "", requirements: "" });
    setAnalysisResult(null);
    setError("");
  };

  return (
    <div className="analyze-cv-page">
      <div className="analyze-cv-container">
        {/* Progress Steps */}
        <div className="progress-steps">
          {[1, 2, 3, 4].map((stepNum) => (
            <div
              key={stepNum}
              className={`step-indicator ${step >= stepNum ? "active" : ""} ${
                step > stepNum ? "completed" : ""
              }`}
            >
              <div className="step-number">{step > stepNum ? "✓" : stepNum}</div>
              <div className="step-label">
                {stepNum === 1 && "Upload"}
                {stepNum === 2 && "Job Description"}
                {stepNum === 3 && "Analyzing"}
                {stepNum === 4 && "Results"}
              </div>
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* Step 1: Upload Resume */}
          {step === 1 && (
            <motion.div
              key="upload"
              className="analyze-step"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <h1 className="step-title">Upload Your Resume</h1>
              <p className="step-subtitle">
                Upload your CV in PDF or DOCX format to get started
              </p>

              <div className="upload-area">
                <input
                  type="file"
                  id="resume-upload"
                  accept=".pdf,.docx,.doc"
                  onChange={handleFileChange}
                  className="file-input"
                />
                <label htmlFor="resume-upload" className="upload-label">
                  {resumeFile ? (
                    <div className="file-selected">
                      <span className="file-icon">📄</span>
                      <span className="file-name">{resumeFile.name}</span>
                      <button
                        className="remove-file"
                        onClick={(e) => {
                          e.stopPropagation();
                          setResumeFile(null);
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <div className="upload-placeholder">
                      <div className="upload-icon">📤</div>
                      <p className="upload-text">
                        Click to upload or drag and drop
                      </p>
                      <p className="upload-hint">PDF or DOCX (Max 10MB)</p>
                    </div>
                  )}
                </label>
              </div>

              {error && <div className="error-message">{error}</div>}

              <motion.button
                className="btn-primary-large"
                onClick={handleUpload}
                disabled={!resumeFile || uploading}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {uploading ? "Uploading..." : "Continue"}
              </motion.button>
            </motion.div>
          )}

          {/* Step 2: Job Description */}
          {step === 2 && (
            <motion.div
              key="job-description"
              className="analyze-step"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <h1 className="step-title">Enter Job Description</h1>
              <p className="step-subtitle">
                Paste the job description to analyze how well your resume matches
              </p>

              <div className="job-description-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>Job Title (Optional)</label>
                    <input
                      type="text"
                      value={jobDescription.title}
                      onChange={(e) =>
                        setJobDescription({ ...jobDescription, title: e.target.value })
                      }
                      placeholder="e.g., Software Engineer"
                    />
                  </div>
                  <div className="form-group">
                    <label>Company (Optional)</label>
                    <input
                      type="text"
                      value={jobDescription.company}
                      onChange={(e) =>
                        setJobDescription({ ...jobDescription, company: e.target.value })
                      }
                      placeholder="e.g., Tech Company Inc."
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Job Description *</label>
                  <textarea
                    value={jobDescription.description}
                    onChange={(e) =>
                      setJobDescription({ ...jobDescription, description: e.target.value })
                    }
                    placeholder="Paste the full job description here..."
                    rows={12}
                    required
                  />
                </div>
              </div>

              {error && <div className="error-message">{error}</div>}

              <div className="step-actions">
                <button className="btn-secondary" onClick={() => setStep(1)}>
                  Back
                </button>
                <motion.button
                  className="btn-primary-large"
                  onClick={handleAnalyze}
                  disabled={analyzing}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Analyze Resume
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Analyzing */}
          {step === 3 && (
            <motion.div
              key="analyzing"
              className="analyze-step analyzing-step"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
            >
              <div className="analyzing-content">
                <div className="analyzing-spinner"></div>
                <h2 className="analyzing-title">Analyzing Your Resume...</h2>
                <p className="analyzing-subtitle">
                  Our AI is comparing your resume with the job description
                </p>
                <div className="analyzing-steps">
                  <div className="analyzing-step-item">✓ Extracting resume content</div>
                  <div className="analyzing-step-item">✓ Processing job requirements</div>
                  <div className="analyzing-step-item active">Analyzing match...</div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 4: Results */}
          {step === 4 && analysisResult && (
            <motion.div
              key="results"
              className="analyze-step results-step"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <ResultsView result={analysisResult} onReset={handleReset} token={token} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// Results Component
function ResultsView({ result, onReset, token }) {
  const navigate = useNavigate();
  const [creatingCV, setCreatingCV] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);

  useEffect(() => {
    // Fetch templates when component mounts
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await fetch(`${API_URL}/api/templates/`);
      if (response.ok) {
        const data = await response.json();
        setTemplates(data);
        // Select first template by default
        if (data.length > 0) {
          setSelectedTemplate(data[0].template_id);
        }
      }
    } catch (err) {
      console.error("Error fetching templates:", err);
    }
  };

  const handleCreateOptimizedCV = async () => {
    if (!result.analysis_id) {
      alert("Analysis ID not found. Please try analyzing again.");
      return;
    }

    if (!selectedTemplate) {
      alert("Please select a template");
      return;
    }

    setCreatingCV(true);
    try {
      const formData = new FormData();
      formData.append("analysis_id", result.analysis_id);
      formData.append("template_id", selectedTemplate);

      const response = await fetch(`${API_URL}/api/analysis/create-optimized-cv`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Failed to create optimized CV");
      }

      const data = await response.json();
      
      // Navigate to CV Builder with the created CV
      navigate(`/build/${selectedTemplate}?cvId=${data.cv_id}&optimized=true`);
    } catch (err) {
      alert("Error creating optimized CV: " + err.message);
    } finally {
      setCreatingCV(false);
      setShowTemplateModal(false);
    }
  };

  const getScoreColor = (score) => {
    if (score >= 80) return "#4cf2ff";
    if (score >= 60) return "#82a0ff";
    return "#ff6b6b";
  };

  const getScoreLabel = (score) => {
    if (score >= 80) return "Excellent Match";
    if (score >= 60) return "Good Match";
    if (score >= 40) return "Fair Match";
    return "Needs Improvement";
  };

  return (
    <div className="results-container">
      <div className="results-header">
        <h1 className="results-title">Analysis Complete!</h1>
        <div className="header-actions">
          <motion.button
            className="btn-primary-large"
            onClick={() => setShowTemplateModal(true)}
            disabled={creatingCV}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {creatingCV ? "Creating..." : "✨ Create Optimized CV"}
          </motion.button>
          <button className="btn-secondary" onClick={onReset}>
            Analyze Another
          </button>
        </div>
      </div>

      {/* Fit Score */}
      <div className="fit-score-card">
        <div className="score-circle" style={{ borderColor: getScoreColor(result.fit_score) }}>
          <div className="score-value" style={{ color: getScoreColor(result.fit_score) }}>
            {Math.round(result.fit_score)}%
          </div>
          <div className="score-label">{getScoreLabel(result.fit_score)}</div>
        </div>
      </div>

      {/* Strengths */}
      <div className="results-section">
        <h2 className="section-title">
          <span className="section-icon">✅</span> Strengths
        </h2>
        <div className="results-list">
          {result.strengths?.map((strength, index) => (
            <motion.div
              key={index}
              className="result-item positive"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              {strength}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Weaknesses */}
      <div className="results-section">
        <h2 className="section-title">
          <span className="section-icon">⚠️</span> Areas for Improvement
        </h2>
        <div className="results-list">
          {result.weaknesses?.map((weakness, index) => (
            <motion.div
              key={index}
              className="result-item negative"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              {weakness}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Missing Keywords */}
      {result.missing_keywords && result.missing_keywords.length > 0 && (
        <div className="results-section">
          <h2 className="section-title">
            <span className="section-icon">🔑</span> Missing Keywords
          </h2>
          <div className="keywords-list">
            {result.missing_keywords.map((keyword, index) => (
              <span key={index} className="keyword-tag">
                {keyword}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations */}
      <div className="results-section">
        <h2 className="section-title">
          <span className="section-icon">💡</span> Recommendations
        </h2>
        <div className="results-list">
          {result.recommendations?.map((rec, index) => (
            <motion.div
              key={index}
              className="result-item recommendation"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              {rec}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Detailed Analysis */}
      {result.detailed_analysis && (
        <div className="results-section">
          <h2 className="section-title">
            <span className="section-icon">📋</span> Explicit Analysis
          </h2>
          <div className="detailed-analysis">
            {result.detailed_analysis.summary && (
              <div className="analysis-block">
                <h3 className="analysis-subtitle">Summary</h3>
                <p className="analysis-text">{result.detailed_analysis.summary}</p>
              </div>
            )}
            {result.detailed_analysis.skill_analysis && (
              <div className="analysis-block">
                <h3 className="analysis-subtitle">Skill Analysis</h3>
                <p className="analysis-text">{result.detailed_analysis.skill_analysis}</p>
              </div>
            )}
            {result.detailed_analysis.experience_analysis && (
              <div className="analysis-block">
                <h3 className="analysis-subtitle">Experience Analysis</h3>
                <p className="analysis-text">{result.detailed_analysis.experience_analysis}</p>
              </div>
            )}
            {result.detailed_analysis.education_analysis && (
              <div className="analysis-block">
                <h3 className="analysis-subtitle">Education Analysis</h3>
                <p className="analysis-text">{result.detailed_analysis.education_analysis}</p>
              </div>
            )}
            {result.detailed_analysis.keyword_coverage && (
              <div className="analysis-block">
                <h3 className="analysis-subtitle">Keyword Coverage</h3>
                <p className="analysis-text">{result.detailed_analysis.keyword_coverage}</p>
              </div>
            )}
            {result.detailed_analysis.improvement_areas && (
              <div className="analysis-block">
                <h3 className="analysis-subtitle">Improvement Areas</h3>
                <p className="analysis-text">{result.detailed_analysis.improvement_areas}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Semantic Analysis */}
      {result.semantic_analysis && (
        <div className="results-section">
          <h2 className="section-title">
            <span className="section-icon">📊</span> Match Scores
          </h2>
          <div className="semantic-grid">
            <div className="semantic-item">
              <div className="semantic-label">Skill Match</div>
              <div className="semantic-bar">
                <div
                  className="semantic-fill"
                  style={{
                    width: `${(result.semantic_analysis.skill_match || 0) * 100}%`,
                  }}
                ></div>
              </div>
              <div className="semantic-value">
                {Math.round((result.semantic_analysis.skill_match || 0) * 100)}%
              </div>
            </div>
            <div className="semantic-item">
              <div className="semantic-label">Experience Match</div>
              <div className="semantic-bar">
                <div
                  className="semantic-fill"
                  style={{
                    width: `${(result.semantic_analysis.experience_match || 0) * 100}%`,
                  }}
                ></div>
              </div>
              <div className="semantic-value">
                {Math.round((result.semantic_analysis.experience_match || 0) * 100)}%
              </div>
            </div>
            <div className="semantic-item">
              <div className="semantic-label">Education Match</div>
              <div className="semantic-bar">
                <div
                  className="semantic-fill"
                  style={{
                    width: `${(result.semantic_analysis.education_match || 0) * 100}%`,
                  }}
                ></div>
              </div>
              <div className="semantic-value">
                {Math.round((result.semantic_analysis.education_match || 0) * 100)}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Template Selection Modal */}
      {showTemplateModal && (
        <div className="modal-overlay" onClick={() => setShowTemplateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Select a Template</h2>
            <p>Choose a template for your optimized CV:</p>
            <div className="template-selection">
              {templates.map((template) => (
                <div
                  key={template.template_id}
                  className={`template-option ${
                    selectedTemplate === template.template_id ? "selected" : ""
                  }`}
                  onClick={() => setSelectedTemplate(template.template_id)}
                >
                  <h3>{template.name}</h3>
                  <p>{template.description}</p>
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => setShowTemplateModal(false)}
              >
                Cancel
              </button>
              <motion.button
                className="btn-primary"
                onClick={handleCreateOptimizedCV}
                disabled={creatingCV || !selectedTemplate}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {creatingCV ? "Creating..." : "Create CV"}
              </motion.button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

