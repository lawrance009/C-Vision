import { useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import "./Auth.css";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    await login(email, password);
    navigate("/dashboard");
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        {/* LEFT – FORM */}
        <motion.div
          className="auth-form-container"
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="auth-form-wrapper">
            <div className="auth-brand">CVision</div>

            <h2 className="auth-title">Welcome back</h2>
            <p className="auth-subtitle">
              Sign in to continue building your professional identity
            </p>

            <form onSubmit={handleSubmit} className="auth-form">
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <input className="up"
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button type="submit" className="auth-submit-btn">
                Sign In
              </button>
            </form>

            <div className="auth-switch">
              <span>Don’t have an account? </span>
              <Link to="/signup" className="auth-link">
                Create one
              </Link>
            </div>
          </div>
        </motion.div>

        {/* RIGHT – IMAGE */}
        <div className="auth-visual"></div>
      </div>
    </div>
  );
}
