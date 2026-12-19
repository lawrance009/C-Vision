import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import "./TemplateSelection.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function TemplateSelection() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { token } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await fetch(`${API_URL}/api/templates/`);
      if (!response.ok) throw new Error("Failed to fetch templates");
      
      const data = await response.json();
      setTemplates(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectTemplate = (templateId) => {
    navigate(`/build/${templateId}`);
  };

  if (loading) {
    return (
      <div className="template-selection-page">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Loading templates...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="template-selection-page">
        <div className="error-container">
          <p>Error: {error}</p>
          <button onClick={fetchTemplates}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="template-selection-page">
      <div className="template-selection-container">
        <motion.div
          className="template-selection-header"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1>Choose Your CV Template</h1>
          <p>Select a professional template to start building your CV</p>
        </motion.div>

        <div className="templates-grid">
          {templates.map((template, index) => (
            <motion.div
              key={template.template_id}
              className="template-card"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ scale: 1.05 }}
              onClick={() => handleSelectTemplate(template.template_id)}
            >
              <div className="template-preview">
                {template.preview_image ? (
                  <img src={template.preview_image} alt={template.name} />
                ) : (
                  <div className="template-placeholder">
                    <span>{template.name.charAt(0)}</span>
                  </div>
                )}
                {template.is_premium && (
                  <div className="premium-badge">Premium</div>
                )}
              </div>
              <div className="template-info">
                <h3>{template.name}</h3>
                <p>{template.description}</p>
                <div className="template-category">
                  <span>{template.category}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {templates.length === 0 && (
          <div className="no-templates">
            <p>No templates available. Please contact support.</p>
          </div>
        )}
      </div>
    </div>
  );
}

