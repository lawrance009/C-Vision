import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import "./Dashboard.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function Dashboard() {
  const { user, logout, token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [cvs, setCvs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeSection, setActiveSection] = useState("overview");
  const [stats, setStats] = useState({
    totalCVs: 0,
    recentActivity: 0,
  });

  useEffect(() => {
    if (token) {
      fetchUserCVs();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUserCVs = async () => {
    try {
      const response = await fetch(`${API_URL}/api/cv/`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setCvs(data);
        setStats({
          totalCVs: data.length,
          recentActivity: data.filter(
            (cv) =>
              new Date(cv.updated_at) >
              new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
          ).length,
        });
      }
    } catch (error) {
      console.error("Error fetching CVs:", error);
    } finally {
      setLoading(false);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    return "Good Evening";
  };

  const menuItems = [
    { id: "overview", label: "Overview", icon: "📊", path: "/dashboard" },
    { id: "analyze", label: "Analyze CV", icon: "🔍", path: "/analyze" },
    { id: "templates", label: "Templates", icon: "✨", path: "/templates" },
    { id: "my-cvs", label: "My CVs", icon: "📄", path: "/dashboard" },
    { id: "settings", label: "Settings", icon: "⚙️", path: "/dashboard" },
  ];

  const handleMenuClick = (item) => {
    setActiveSection(item.id);
    if (item.path !== "/dashboard") {
      navigate(item.path);
    }
  };

  return (
    <div className="dashboard-page">
      {/* SIDEBAR */}
      <motion.aside
        className={`dashboard-sidebar ${sidebarOpen ? "open" : "closed"}`}
        initial={{ x: -280 }}
        animate={{ x: sidebarOpen ? 0 : -280 }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
      >
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <span className="logo-icon">📄</span>
            <span className="logo-text">CVision</span>
          </div>
          <button
            className="sidebar-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? "←" : "→"}
          </button>
        </div>

        <nav className="sidebar-nav">
          {menuItems.map((item) => (
            <motion.button
              key={item.id}
              className={`nav-item ${activeSection === item.id ? "active" : ""}`}
              onClick={() => handleMenuClick(item)}
              whileHover={{ x: 4 }}
              whileTap={{ scale: 0.98 }}
            >
              <span className="nav-icon">{item.icon}</span>
              {sidebarOpen && <span className="nav-label">{item.label}</span>}
            </motion.button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="profile-avatar">
              {user?.full_name?.charAt(0).toUpperCase() || "U"}
            </div>
            {sidebarOpen && (
              <div className="profile-info">
                <div className="profile-name">
                  {user?.full_name?.split(" ")[0] || "User"}
                </div>
                <div className="profile-email">{user?.email}</div>
              </div>
            )}
          </div>
          <button
            className="logout-button"
            onClick={() => {
              logout();
              navigate("/");
            }}
          >
            {sidebarOpen ? "Logout" : "🚪"}
          </button>
        </div>
      </motion.aside>

      {/* MAIN CONTENT */}
      <div className="dashboard-main">
        <div className="dashboard-container">
        {/* Welcome Section */}
        <motion.div
          className="dashboard-welcome"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="welcome-content">
            <h1 className="welcome-title">
              {getGreeting()}, {user?.full_name?.split(" ")[0] || "User"}! 👋
            </h1>
            <p className="welcome-subtitle">
              Ready to create or analyze your next CV? Let's get started.
            </p>
          </div>
          <div className="user-avatar">
            <div className="avatar-circle">
              {user?.full_name?.charAt(0).toUpperCase() || "U"}
            </div>
          </div>
        </motion.div>

        {/* Stats Cards */}
        <div className="dashboard-stats">
          <motion.div
            className="stat-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="stat-icon">📄</div>
            <div className="stat-content">
              <h3 className="stat-value">{stats.totalCVs}</h3>
              <p className="stat-label">Total CVs</p>
            </div>
          </motion.div>

          <motion.div
            className="stat-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="stat-icon">⚡</div>
            <div className="stat-content">
              <h3 className="stat-value">{stats.recentActivity}</h3>
              <p className="stat-label">This Week</p>
            </div>
          </motion.div>

          <motion.div
            className="stat-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="stat-icon">🎯</div>
            <div className="stat-content">
              <h3 className="stat-value">5</h3>
              <p className="stat-label">Templates</p>
            </div>
          </motion.div>
        </div>

        {/* Quick Actions */}
        <div className="dashboard-actions">
          <motion.h2
            className="section-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            Quick Actions
          </motion.h2>

          <div className="action-cards">
            <motion.div
              className="action-card primary"
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 }}
              whileHover={{ scale: 1.02, y: -5 }}
              onClick={() => navigate("/analyze")}
            >
              <div className="action-icon">🔍</div>
              <h3 className="action-title">Analyze My CV</h3>
              <p className="action-description">
                Upload your resume and get AI-powered analysis with fit scores
                and recommendations
              </p>
              <div className="action-arrow">→</div>
            </motion.div>

            <motion.div
              className="action-card secondary"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.6 }}
              whileHover={{ scale: 1.02, y: -5 }}
              onClick={() => navigate("/templates")}
            >
              <div className="action-icon">✨</div>
              <h3 className="action-title">Build a CV</h3>
              <p className="action-description">
                Create a professional CV from scratch using our beautiful
                templates
              </p>
              <div className="action-arrow">→</div>
            </motion.div>
          </div>
        </div>

        {/* Recent CVs */}
        {cvs.length > 0 && (
          <div className="dashboard-recent">
            <motion.div
              className="recent-header"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
            >
              <h2 className="section-title">Your Recent CVs</h2>
              <button
                className="view-all-btn"
                onClick={() => navigate("/templates")}
              >
                View All
              </button>
            </motion.div>

            <div className="recent-cvs-grid">
              {cvs.slice(0, 3).map((cv, index) => (
                <motion.div
                  key={cv.cv_id}
                  className="recent-cv-card"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.8 + index * 0.1 }}
                  whileHover={{ scale: 1.02, y: -5 }}
                  onClick={() => navigate(`/build/${cv.template_id}?cvId=${cv.cv_id}`)}
                >
                  <div className="cv-card-header">
                    <div className="cv-card-icon">📋</div>
                    <span className="cv-card-date">
                      {new Date(cv.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                  <h3 className="cv-card-title">{cv.cv_name}</h3>
                  <p className="cv-card-preview">
                    {cv.cv_data.personal_info?.full_name || "Untitled CV"}
                  </p>
                  <div className="cv-card-footer">
                    <span className="cv-card-template">
                      Template #{cv.template_id.slice(-4)}
                    </span>
                    <button className="cv-card-edit">Edit →</button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State for CVs */}
        {!loading && cvs.length === 0 && (
          <motion.div
            className="dashboard-empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
          >
            <div className="empty-icon">📝</div>
            <h3 className="empty-title">No CVs Yet</h3>
            <p className="empty-description">
              Start building your first professional CV to get started!
            </p>
            <motion.button
              className="empty-action-btn"
              onClick={() => navigate("/templates")}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Create Your First CV
            </motion.button>
          </motion.div>
        )}

        </div>
      </div>
    </div>
  );
}
