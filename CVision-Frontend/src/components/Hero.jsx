import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Hero() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const handleAnalyzeClick = () => {
    if (isAuthenticated) {
      navigate("/analyze");
    } else {
      navigate("/login");
    }
  };

  const handleBuildClick = () => {
    if (isAuthenticated) {
      navigate("/templates");
    } else {
      navigate("/login");
    }
  };
  return (
    <section id="hero" className="hero">
      <motion.div
        className="hero-content"
        initial="hidden"
        animate="visible"
        variants={{
          hidden: {},
          visible: {
            transition: {
              staggerChildren: 0.15,
            },
          },
        }}
      >
        {/* HERO TITLE */}
        <motion.h1
          className="hero-title"
          variants={{
            hidden: { opacity: 0, y: 20 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          See Your CV Through the Eyes of Recruiters and AI
        </motion.h1>

        {/* HERO SUBTITLE */}
        <motion.p
          className="hero-subtitle"
          variants={{
            hidden: { opacity: 0, y: 20 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          CVision uses ResuMind AI to analyze, optimize, and build resumes that
          stand out to recruiters and applicant tracking systems.
        </motion.p>

        {/* HERO ACTIONS */}
        <motion.div
          className="hero-actions"
          variants={{
            hidden: { opacity: 0, y: 20 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          <motion.button
            className="btn btn-primary"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.96 }}
            onClick={handleAnalyzeClick}
          >
            Analyze My CV
          </motion.button>

          <motion.button
            className="btn btn-ghost"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.96 }}
            onClick={handleBuildClick}
          >
            Build a CV
          </motion.button>
        </motion.div>
      </motion.div>
    </section>
  );
}
