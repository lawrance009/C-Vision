import { motion } from "framer-motion";

export default function Footer() {
  return (
    <footer className="footer">
      <motion.div
        className="footer-container"
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        {/* COLUMN 1 — BRAND / CONTACT */}
        <div className="footer-col">
          <h3 className="footer-logo">CVision</h3>
          <p className="footer-text">
            AI-assisted resume analysis and CV building platform focused on
            clarity, structure, and real-world hiring practices.
          </p>

          <div className="footer-contact">
            <p>📍 Nicosia, Cyprus</p>
            <p>✉️ contact@cvision.org</p>
          </div>
        </div>

        {/* COLUMN 2 — LINKS */}
        <div className="footer-col">
          <h4>Explore</h4>
          <ul className="footer-links">
            <li><a href="#home">Home</a></li>
            <li><a href="#features">Features</a></li>
            <li><a href="#statistics">Analyze CV</a></li>
            <li><a href="#testimonials">Build CV</a></li>
            <li><a href="#about">About</a></li>
            <li><a href="#contact">Contact</a></li>
          </ul>
        </div>

        {/* COLUMN 3 — NEWSLETTER */}
        <div className="footer-col">
          <h4>Stay Updated</h4>
          <p className="footer-text">
            Subscribe to receive updates about CVision, features, and research
            progress.
          </p>

          <form className="footer-newsletter">
            <input
              type="email"
              placeholder="Your email address"
              required
            />
            <button type="submit">Subscribe</button>
          </form>

          <div className="footer-socials">
            <a href="#" aria-label="LinkedIn">in</a>
            <a href="#" aria-label="Twitter">𝕏</a>
            <a href="#" aria-label="GitHub">GH</a>
          </div>
        </div>
      </motion.div>

      {/* BOTTOM */}
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} CVision.org — All rights reserved.</span>
      </div>
    </footer>
  );
}
