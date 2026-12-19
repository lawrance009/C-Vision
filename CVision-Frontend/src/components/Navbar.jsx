import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";

const navLinks = [
  { label: "Home", target: "home", isLink: true },
  { label: "Features", target: "features", isLink: true },
  { label: "Analyze CV", target: "/analyze", isLink: false, requiresAuth: true },
  { label: "Build CV", target: "/templates", isLink: false, requiresAuth: true },
  { label: "About Us", target: "about", isLink: true },
  { label: "Contact", target: "contact", isLink: true },
];

export default function Navbar() {
  const [isVisible, setIsVisible] = useState(false);
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuth();

  useEffect(() => {
    const handleScroll = () => {
      const halfScreen = window.innerHeight * 0.5;
      setIsVisible(window.scrollY > halfScreen);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav className={`navbar ${isVisible ? "nav-visible" : "nav-hidden"}`}>
      <motion.div
        className="nav-content"
        initial={{ opacity: 0, y: -20 }}
        animate={{
          opacity: isVisible ? 1 : 0,
          y: isVisible ? 0 : -20,
        }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      >
        {/* LEFT */}
        <div className="nav-left">
          <span className="logo-text">CVision</span>
          <span className="powered-badge">Powered by ResuMind AI</span>
        </div>

        {/* CENTER */}
        <ul className="nav-links">
          {navLinks.map((item) => (
            <li key={item.target}>
              {item.isLink ? (
                <motion.a
                  href={`#${item.target}`}
                  whileHover={{ scale: 1.08 }}
                  transition={{ duration: 0.15, ease: "easeOut" }}
                  style={{ display: "inline-block" }}
                >
                  {item.label}
                </motion.a>
              ) : (
                <motion.button
                  className="nav-link-button"
                  onClick={() => {
                    if (item.requiresAuth && !isAuthenticated) {
                      navigate("/login");
                    } else {
                      navigate(item.target);
                    }
                  }}
                  whileHover={{ scale: 1.08 }}
                  transition={{ duration: 0.15, ease: "easeOut" }}
                >
                  {item.label}
                </motion.button>
              )}
            </li>
          ))}
        </ul>

        {/* RIGHT */}
        <div className="nav-right">
          {isAuthenticated ? (
            <>
              <div className="user-avatar-nav">
                {user?.full_name
                  ? user.full_name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()
                      .slice(0, 2)
                  : "U"}
              </div>
              <motion.button
                className="btn btn-ghost"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  logout();
                  navigate("/");
                }}
              >
                Logout
              </motion.button>
            </>
          ) : (
            <>
              <motion.button
                className="btn btn-ghost"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => navigate("/login")}
              >
                Login
              </motion.button>

              <motion.button
                className="btn btn-primary"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => navigate("/signup")}
              >
                Sign Up
              </motion.button>
            </>
          )}
        </div>
      </motion.div>
    </nav>
  );
}
